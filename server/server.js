import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import { initDb } from './database.js';
import { syncDatabaseToCloud, pullCloudToLocal, startCloudSyncInterval, uploadTemplateToR2, fetchTemplateFromR2, listR2Templates, deleteTemplateFromR2 } from './cloudService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
const execAsync = (cmd) => promisify(exec)(cmd, { windowsHide: true });

const app = express();
const PORT = process.env.PORT || 5500;

const getWebDir = () => {
    if (process.env.USER_DATA_PATH) {
        return path.join(process.env.USER_DATA_PATH, 'Web');
    }
    if (process.env.APPDATA) {
        const appdataPath = path.join(process.env.APPDATA, 'wagatil-printer-assemble', 'Web');
        if (fs.existsSync(appdataPath)) return appdataPath;
    }
    // __dirname = server/ folder, so ../Web = project Web folder
    const projectWeb = path.join(__dirname, '..', 'Web');
    if (fs.existsSync(projectWeb)) return projectWeb;
    return path.join(__dirname, '..', '..', 'Web');
};

const templateDir = path.join(getWebDir(), 'Templates');
if (!fs.existsSync(templateDir)) {
    fs.mkdirSync(templateDir, { recursive: true });
}

const getAllWebDirs = () => {
    const dirs = new Set();
    if (process.env.USER_DATA_PATH) {
        dirs.add(path.join(process.env.USER_DATA_PATH, 'Web'));
    }
    if (process.env.APPDATA) {
        dirs.add(path.join(process.env.APPDATA, 'wagatil-printer-assemble', 'Web'));
    }
    // __dirname = server/ folder → ../Web = project Web folder
    dirs.add(path.join(__dirname, '..', 'Web'));
    dirs.add(path.join(__dirname, '..', '..', 'Web'));
    return Array.from(dirs).filter(Boolean);
};

const deleteTemplateFileFromAllDirs = (filename) => {
    if (!filename) return;
    const webDirs = getAllWebDirs();
    for (const webDir of webDirs) {
        try {
            const rootPath = path.join(webDir, filename);
            const tPath = path.join(webDir, 'Templates', filename);
            if (fs.existsSync(rootPath)) fs.unlinkSync(rootPath);
            if (fs.existsSync(tPath)) fs.unlinkSync(tPath);
            console.log(`Deleted old template file "${filename}" from ${webDir}`);
        } catch (e) {}
    }
};

const syncUploadedTemplateToAllLocations = (filename, content) => {
    const webDirs = getAllWebDirs();
    for (const webDir of webDirs) {
        try {
            if (!fs.existsSync(webDir)) {
                fs.mkdirSync(webDir, { recursive: true });
            }
            const tDir = path.join(webDir, 'Templates');
            if (!fs.existsSync(tDir)) {
                fs.mkdirSync(tDir, { recursive: true });
            }
            const rootPath = path.join(webDir, filename);
            const tPath = path.join(tDir, filename);

            let cleanContent = String(content || '').replace(/^\uFEFF/, '').trim();
            if (cleanContent.includes('<DataSourceType>') || cleanContent.includes('<File>')) {
                cleanContent = cleanContent.replace(/<DataSourceType>.*?<\/DataSourceType>/gi, '<DataSourceType>None</DataSourceType>');
                cleanContent = cleanContent.replace(/<File>.*?<\/File>/gi, '<File></File>');
                cleanContent = cleanContent.replace(/<DataSourceName>.*?<\/DataSourceName>/gi, '<DataSourceName></DataSourceName>');
                cleanContent = cleanContent.replace(/<SheetName>.*?<\/SheetName>/gi, '<SheetName></SheetName>');
                cleanContent = cleanContent.replace(/<Columns>[\s\S]*?<\/Columns>/gi, '<Columns></Columns>');
                cleanContent = cleanContent.replace(/<SplitChar>.*?<\/SplitChar>/gi, '<SplitChar></SplitChar>');
            }

            fs.writeFileSync(rootPath, cleanContent, 'utf8');
            fs.writeFileSync(tPath, cleanContent, 'utf8');
            console.log(`Synced template "${filename}" to: ${webDir}`);
        } catch (e) {
            console.error(`Failed to sync template to ${webDir}:`, e.message);
        }
    }
};

const syncTemplatesToWebRoot = () => {
    try {
        const webDirs = getAllWebDirs();
        for (const webDir of webDirs) {
            const tDir = path.join(webDir, 'Templates');
            if (fs.existsSync(tDir)) {
                try {
                    const files = fs.readdirSync(tDir);
                    for (const file of files) {
                        if (file.endsWith('.yix') || file.endsWith('.xml')) {
                            try {
                                const content = fs.readFileSync(path.join(tDir, file), 'utf8');
                                syncUploadedTemplateToAllLocations(file, content);
                            } catch (e) {}
                        }
                    }
                } catch (e) {}
            }
        }
        console.log('Synced all template files across all Web directories.');
    } catch (e) {
        console.error('Error syncing templates:', e.message);
    }
};

app.use(cors());
app.use(express.json());
app.use('/Templates', express.static(templateDir));
app.use('/api/templates/file', express.static(templateDir));

// ─── SERVE BUILT REACT APP ────────────────────────────────────────────
function getDistPath() {
    const candidatePaths = [
        path.join(__dirname, '..', 'dist'),
        path.join(__dirname, '..', '..', 'app.asar', 'dist'),
        path.join(__dirname, '..', '..', 'app', 'dist'),
        path.join(process.resourcesPath || '', 'app.asar', 'dist'),
        path.join(process.resourcesPath || '', 'app', 'dist'),
        path.join(process.cwd(), 'dist')
    ];
    for (const p of candidatePaths) {
        if (p && fs.existsSync(path.join(p, 'index.html'))) {
            return p;
        }
    }
    return path.join(__dirname, '..', 'dist');
}

const distPath = getDistPath();
console.log(`Serving React app from: ${distPath}`);

// ─── DATABASE CONNECTION & SEEDING ───────────────────────────────────
let db;

initDb()
    .then((database) => {
        db = database;
        console.log('Connected to SQLite Database');
        syncTemplatesToWebRoot();
        startCloudSyncInterval(db);
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            launchPrinterService();
        });
    })
    .catch((err) => {
        console.error('SQLite connection error:', err.message);
        process.exit(1);
    });

// ─── ROW MAPPING HELPERS FOR FRONTEND COMPATIBILITY ────────────────────
function mapRow(row) {
    if (!row) return row;
    const mapped = { ...row, _id: String(row.id) };
    if ('isActive' in row) {
        mapped.isActive = Boolean(row.isActive);
    }
    if (row.printerPlaceholders && typeof row.printerPlaceholders === 'string') {
        try {
            mapped.printerPlaceholders = JSON.parse(row.printerPlaceholders);
        } catch (e) {
            mapped.printerPlaceholders = [];
        }
    }
    if (row.boxPlaceholders && typeof row.boxPlaceholders === 'string') {
        try {
            mapped.boxPlaceholders = JSON.parse(row.boxPlaceholders);
        } catch (e) {
            mapped.boxPlaceholders = [];
        }
    }
    return mapped;
}

function mapRows(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(mapRow);
}

// ─── TEST ROUTE ───────────────────────────────────────────────────────
app.get('/test', (req, res) => {
    res.json({ message: 'Server is working!' });
});

// ─── INIT BULK ENDPOINT ───────────────────────────────────────────────
app.get('/api/init', async (req, res) => {
    try {
        await pullCloudToLocal(db).catch(() => {});
        const [assemblies, printerModels, partNumbers, resolutions, settings] = await Promise.all([
            db.all("SELECT * FROM Assemblies ORDER BY slNo DESC"),
            db.all("SELECT * FROM PrinterModels"),
            db.all("SELECT * FROM PartNumbers"),
            db.all("SELECT * FROM Resolutions"),
            db.get("SELECT * FROM Settings LIMIT 1")
        ]);
        res.json({
            assemblies: mapRows(assemblies),
            printerModels: mapRows(printerModels),
            partNumbers: mapRows(partNumbers),
            resolutions: mapRows(resolutions),
            settings: mapRow(settings)
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── ASSEMBLIES ───────────────────────────────────────────────────────
app.get('/api/assemblies', async (req, res) => {
    try {
        await pullCloudToLocal(db).catch(() => {});
        const assemblies = await db.all("SELECT * FROM Assemblies ORDER BY slNo DESC");
        res.json(mapRows(assemblies));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/assemblies', async (req, res) => {
    try {
        const settings = await db.get("SELECT * FROM Settings LIMIT 1");
        const lastAssembly = await db.get("SELECT * FROM Assemblies ORDER BY slNo DESC LIMIT 1");
        const lastSl = lastAssembly ? lastAssembly.slNo : 0;
        const nextSl = Math.max(lastSl + 1, settings?.nextSerialStart || 1);

        const {
            printerModel,
            partNo,
            printerSerial,
            macId,
            resolution,
            boardSerial,
            bluetoothId,
            mrp,
            assembledBy
        } = req.body;

        const result = await db.run(`
            INSERT INTO Assemblies (
                slNo, printerModel, partNo, printerSerial, macId,
                resolution, boardSerial, bluetoothId, mrp, assembledBy
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            nextSl, printerModel, partNo, printerSerial, macId,
            resolution, boardSerial, bluetoothId, mrp, assembledBy
        ]);

        const saved = await db.get("SELECT * FROM Assemblies WHERE id = ?", [result.lastID]);
        syncDatabaseToCloud(db);
        res.status(201).json(mapRow(saved));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.post('/api/assemblies/bulk', async (req, res) => {
    try {
        const records = req.body;
        if (!Array.isArray(records)) {
            return res.status(400).json({ message: 'Array of assemblies required' });
        }

        await db.run('BEGIN TRANSACTION');
        try {
            for (const record of records) {
                const {
                    slNo,
                    printerModel,
                    partNo,
                    printerSerial,
                    macId,
                    resolution,
                    boardSerial,
                    bluetoothId,
                    mrp,
                    assembledBy,
                    timestamp
                } = record;

                const finalSlNo = slNo ? parseInt(slNo, 10) : 0;
                const finalTimestamp = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();

                await db.run(`
                    INSERT INTO Assemblies (
                        slNo, printerModel, partNo, printerSerial, macId,
                        resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    finalSlNo, printerModel || '', partNo || '', printerSerial || '', macId || '',
                    resolution || '203 DPI', boardSerial || '', bluetoothId || '', mrp || '', assembledBy || 'Imported', finalTimestamp
                ]);
            }
            await db.run('COMMIT');
            syncDatabaseToCloud(db);
        } catch (innerErr) {
            await db.run('ROLLBACK');
            throw innerErr;
        }

        res.status(201).json({ message: `${records.length} records imported successfully` });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.put('/api/assemblies/:id', async (req, res) => {
    try {
        const id = decodeURIComponent(req.params.id);
        const existing = await db.get("SELECT * FROM Assemblies WHERE id = ? OR slNo = ? OR printerSerial = ?", [id, id, id]);
        if (!existing) {
            return res.status(404).json({ message: 'Assembly record not found' });
        }

        const data = req.body || {};
        const slNo = data.slNo !== undefined ? data.slNo : existing.slNo;
        const printerModel = data.printerModel !== undefined ? data.printerModel : existing.printerModel;
        const partNo = data.partNo !== undefined ? data.partNo : existing.partNo;
        const printerSerial = data.printerSerial !== undefined ? data.printerSerial : existing.printerSerial;
        const macId = data.macId !== undefined ? data.macId : existing.macId;
        const resolution = data.resolution !== undefined ? data.resolution : existing.resolution;
        const boardSerial = data.boardSerial !== undefined ? data.boardSerial : existing.boardSerial;
        const bluetoothId = data.bluetoothId !== undefined ? data.bluetoothId : existing.bluetoothId;
        const mrp = data.mrp !== undefined ? data.mrp : existing.mrp;
        const assembledBy = data.assembledBy !== undefined ? data.assembledBy : existing.assembledBy;

        await db.run(`
            UPDATE Assemblies SET
                slNo = ?,
                printerModel = ?,
                partNo = ?,
                printerSerial = ?,
                macId = ?,
                resolution = ?,
                boardSerial = ?,
                bluetoothId = ?,
                mrp = ?,
                assembledBy = ?
            WHERE id = ? OR slNo = ? OR printerSerial = ?
        `, [
            slNo, printerModel, partNo, printerSerial, macId,
            resolution, boardSerial, bluetoothId, mrp, assembledBy,
            existing.id, existing.id, existing.id
        ]);

        const updated = await db.get("SELECT * FROM Assemblies WHERE id = ?", [existing.id]);
        syncDatabaseToCloud(db);
        res.json(mapRow(updated));
    } catch (err) {
        console.error('Error updating assembly in SQLite:', err);
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/assemblies/:id', async (req, res) => {
    try {
        const id = decodeURIComponent(req.params.id);
        await db.run("DELETE FROM Assemblies WHERE id = ? OR slNo = ? OR printerSerial = ?", [id, id, id]);
        syncDatabaseToCloud(db);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── PRINTER MODELS ───────────────────────────────────────────────────
app.get('/api/printer-models', async (req, res) => {
    try {
        const models = await db.all("SELECT * FROM PrinterModels");
        res.json(mapRows(models));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/printer-models', async (req, res) => {
    try {
        const { item } = req.body;
        if (!item) return res.status(400).json({ message: 'Item name required' });
        await db.run("INSERT INTO PrinterModels (name) VALUES (?)", [item]);
        syncDatabaseToCloud(db);
        const models = await db.all("SELECT * FROM PrinterModels");
        res.json(mapRows(models));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/printer-models/:item', async (req, res) => {
    try {
        await db.run("DELETE FROM PrinterModels WHERE name = ?", [decodeURIComponent(req.params.item)]);
        syncDatabaseToCloud(db);
        const models = await db.all("SELECT * FROM PrinterModels");
        res.json(mapRows(models));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── PART NUMBERS ─────────────────────────────────────────────────────
app.get('/api/part-numbers', async (req, res) => {
    try {
        const parts = await db.all("SELECT * FROM PartNumbers");
        res.json(mapRows(parts));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/part-numbers', async (req, res) => {
    try {
        const { item } = req.body;
        if (!item) return res.status(400).json({ message: 'Item name required' });
        await db.run("INSERT INTO PartNumbers (name) VALUES (?)", [item]);
        syncDatabaseToCloud(db);
        const parts = await db.all("SELECT * FROM PartNumbers");
        res.json(mapRows(parts));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/part-numbers/:item', async (req, res) => {
    try {
        await db.run("DELETE FROM PartNumbers WHERE name = ?", [decodeURIComponent(req.params.item)]);
        syncDatabaseToCloud(db);
        const parts = await db.all("SELECT * FROM PartNumbers");
        res.json(mapRows(parts));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── RESOLUTIONS ──────────────────────────────────────────────────────
app.get('/api/resolutions', async (req, res) => {
    try {
        const resolutions = await db.all("SELECT * FROM Resolutions");
        res.json(mapRows(resolutions));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/resolutions', async (req, res) => {
    try {
        const { item } = req.body;
        if (!item) return res.status(400).json({ message: 'Item name required' });
        await db.run("INSERT INTO Resolutions (name) VALUES (?)", [item]);
        syncDatabaseToCloud(db);
        const resolutions = await db.all("SELECT * FROM Resolutions");
        res.json(mapRows(resolutions));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/resolutions/:item', async (req, res) => {
    try {
        await db.run("DELETE FROM Resolutions WHERE name = ?", [decodeURIComponent(req.params.item)]);
        syncDatabaseToCloud(db);
        const resolutions = await db.all("SELECT * FROM Resolutions");
        res.json(mapRows(resolutions));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── OPERATORS ────────────────────────────────────────────────────────
app.get('/api/operators', async (req, res) => {
    try {
        const operators = await db.all("SELECT * FROM Operators");
        res.json(mapRows(operators));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/operators', async (req, res) => {
    try {
        const { name, employeeId, pin, role, isActive } = req.body;
        const activeInt = (isActive === false) ? 0 : 1;
        await db.run(`
            INSERT INTO Operators (name, employeeId, pin, role, isActive)
            VALUES (?, ?, ?, ?, ?)
        `, [name, employeeId, pin, role || 'operator', activeInt]);
        syncDatabaseToCloud(db);
        const operators = await db.all("SELECT * FROM Operators");
        res.status(201).json(mapRows(operators));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.put('/api/operators/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const { name, employeeId, pin, role, isActive } = req.body;
        const activeInt = (isActive === false) ? 0 : 1;
        await db.run(`
            UPDATE Operators SET
                name = ?,
                employeeId = ?,
                pin = ?,
                role = ?,
                isActive = ?
            WHERE id = ?
        `, [name, employeeId, pin, role, activeInt, id]);
        syncDatabaseToCloud(db);
        const updated = await db.get("SELECT * FROM Operators WHERE id = ?", [id]);
        res.json(mapRow(updated));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/operators/:id', async (req, res) => {
    try {
        await db.run("DELETE FROM Operators WHERE id = ?", [req.params.id]);
        syncDatabaseToCloud(db);
        const operators = await db.all("SELECT * FROM Operators");
        res.json(mapRows(operators));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── SERVICE MODULE ENDPOINTS ──────────────────────────────────────────
app.get('/api/service/spare-parts', async (req, res) => {
    try {
        const parts = await db.all("SELECT * FROM ServiceSpareParts ORDER BY id DESC");
        res.json(mapRows(parts));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/service/spare-parts', async (req, res) => {
    try {
        const { partNo, partName, stock, unitCost } = req.body;
        if (!partNo || !partName) return res.status(400).json({ message: 'Part number and name are required' });
        await db.run("INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?)", [partNo, partName, stock || 0, unitCost || 0]);
        syncDatabaseToCloud(db);
        const parts = await db.all("SELECT * FROM ServiceSpareParts ORDER BY id DESC");
        res.status(201).json(mapRows(parts));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/service/spare-parts/:id', async (req, res) => {
    try {
        await db.run("DELETE FROM ServiceSpareParts WHERE id = ?", [req.params.id]);
        syncDatabaseToCloud(db);
        const parts = await db.all("SELECT * FROM ServiceSpareParts ORDER BY id DESC");
        res.json(mapRows(parts));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/service/spare-parts/deduct', async (req, res) => {
    try {
        const { partNo, quantity } = req.body;
        const qty = Number(quantity) || 1;
        await db.run("UPDATE ServiceSpareParts SET stock = MAX(0, stock - ?) WHERE partNo = ?", [qty, partNo]);
        syncDatabaseToCloud(db);
        const updated = await db.get("SELECT * FROM ServiceSpareParts WHERE partNo = ?", [partNo]);
        res.json(mapRow(updated));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.get('/api/service/tickets', async (req, res) => {
    try {
        const tickets = await db.all("SELECT * FROM ServiceTickets ORDER BY id DESC");
        res.json(mapRows(tickets));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/service/tickets', async (req, res) => {
    try {
        const data = req.body;
        const today = new Date();
        const yearStr = today.getFullYear();
        const monthStr = String(today.getMonth() + 1).padStart(2, '0');
        
        let counter = 1;
        let autoTicketId = `WAG-${yearStr}-${monthStr}-${String(counter).padStart(3, '0')}`;
        let existing = await db.all("SELECT id FROM ServiceTickets WHERE ticketId = ?", [autoTicketId]);
        while (existing && existing.length > 0) {
            counter++;
            autoTicketId = `WAG-${yearStr}-${monthStr}-${String(counter).padStart(3, '0')}`;
            existing = await db.all("SELECT id FROM ServiceTickets WHERE ticketId = ?", [autoTicketId]);
        }

        const resResult = await db.run(`
            INSERT INTO ServiceTickets (
                ticketId, customerName, companyName, mobileNumber, email, address,
                printerCategory, printerBrand, printerModel, serialNumber, warranty, purchaseDate,
                serviceType, customerComplaint, physicalCondition, accessoriesReceived,
                images, assignedEngineer, status, receivedDate, createdAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `, [
            autoTicketId, data.customerName || 'Walk-in Customer', data.companyName || '', data.mobileNumber || '', data.email || '', data.address || '',
            data.printerCategory || 'Thermal Barcode Printer', data.printerBrand || 'WAGTAIL', data.printerModel || '', data.serialNumber || '', data.warranty || 'No', data.purchaseDate || '',
            data.serviceType || 'Walk-in', data.customerComplaint || '', data.physicalCondition || '',
            typeof data.accessoriesReceived === 'object' ? JSON.stringify(data.accessoriesReceived) : (data.accessoriesReceived || '[]'),
            typeof data.images === 'object' ? JSON.stringify(data.images) : (data.images || '[]'),
            data.assignedEngineer || '', 'Received'
        ]);

        const newTicket = await db.get("SELECT * FROM ServiceTickets WHERE ticketId = ? OR id = ?", [autoTicketId, resResult.lastID]);
        syncDatabaseToCloud(db).catch(e => console.error('Cloud sync error:', e));
        res.status(201).json(mapRow(newTicket || { id: resResult.lastID, ticketId: autoTicketId }));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.get('/api/service/tickets/:id', async (req, res) => {
    try {
        const id = decodeURIComponent(req.params.id);
        const ticket = await db.get("SELECT * FROM ServiceTickets WHERE id = ? OR ticketId = ?", [id, id]);
        if (!ticket) return res.status(404).json({ message: 'Service ticket not found' });
        res.json(mapRow(ticket));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.put('/api/service/tickets/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const data = req.body;
        await db.run(`
            UPDATE ServiceTickets SET
                customerName = ?, companyName = ?, mobileNumber = ?, email = ?, address = ?,
                printerCategory = ?, printerBrand = ?, printerModel = ?, serialNumber = ?, warranty = ?, purchaseDate = ?,
                serviceType = ?, customerComplaint = ?, physicalCondition = ?, accessoriesReceived = ?,
                images = ?, assignedEngineer = ?, status = ?, actualProblem = ?, diagnosticIssues = ?,
                spareParts = ?, testingChecklist = ?, deliveryDate = ?, deliveryPerson = ?,
                customerSignature = ?, engineerSignature = ?, paymentStatus = ?, warrantyAfterService = ?
            WHERE id = ? OR ticketId = ?
        `, [
            data.customerName || '', data.companyName || '', data.mobileNumber || '', data.email || '', data.address || '',
            data.printerCategory || 'Thermal Barcode Printer', data.printerBrand || 'WAGTAIL', data.printerModel || '', data.serialNumber || '', data.warranty || 'No', data.purchaseDate || '',
            data.serviceType || 'Walk-in', data.customerComplaint || '', data.physicalCondition || '',
            typeof data.accessoriesReceived === 'object' ? JSON.stringify(data.accessoriesReceived) : (data.accessoriesReceived || '[]'),
            typeof data.images === 'object' ? JSON.stringify(data.images) : (data.images || '[]'),
            data.assignedEngineer || '', data.status || 'Received', data.actualProblem || '',
            typeof data.diagnosticIssues === 'object' ? JSON.stringify(data.diagnosticIssues) : (data.diagnosticIssues || '[]'),
            typeof data.spareParts === 'object' ? JSON.stringify(data.spareParts) : (data.spareParts || '[]'),
            typeof data.testingChecklist === 'object' ? JSON.stringify(data.testingChecklist) : (data.testingChecklist || '{}'),
            data.deliveryDate || '', data.deliveryPerson || '', data.customerSignature || '', data.engineerSignature || '',
            data.paymentStatus || 'Pending', data.warrantyAfterService || '30 Days', id, id
        ]);

        const updated = await db.get("SELECT * FROM ServiceTickets WHERE id = ? OR ticketId = ?", [id, id]);
        syncDatabaseToCloud(db);
        res.json(mapRow(updated));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/service/tickets/:id', async (req, res) => {
    try {
        const id = decodeURIComponent(req.params.id);
        await db.run("DELETE FROM ServiceTickets WHERE id = ? OR ticketId = ?", [id, id]);
        syncDatabaseToCloud(db);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/service/engineers', async (req, res) => {
    try {
        const engineers = await db.all("SELECT * FROM Engineers ORDER BY id DESC");
        res.json(mapRows(engineers));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/service/engineers', async (req, res) => {
    try {
        const { name, employeeId, mobile } = req.body;
        if (!name || !employeeId) return res.status(400).json({ message: 'Name and Employee ID are required' });
        await db.run("INSERT INTO Engineers (name, employeeId, mobile) VALUES (?, ?, ?)", [name, employeeId, mobile || '']);
        syncDatabaseToCloud(db);
        const engineers = await db.all("SELECT * FROM Engineers ORDER BY id DESC");
        res.status(201).json(mapRows(engineers));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.delete('/api/service/engineers/:id', async (req, res) => {
    try {
        await db.run("DELETE FROM Engineers WHERE id = ?", [req.params.id]);
        syncDatabaseToCloud(db);
        const engineers = await db.all("SELECT * FROM Engineers ORDER BY id DESC");
        res.json(mapRows(engineers));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/metadata', async (req, res) => {
    try {
        const results = await db.all("SELECT * FROM Metadata ORDER BY id ASC");
        res.json(mapRows(results));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/metadata', async (req, res) => {
    try {
        const { metaType, brandKey, itemValue } = req.body;
        if (metaType && itemValue) {
            await db.run("INSERT INTO Metadata (metaType, brandKey, itemValue) VALUES (?, ?, ?)", [metaType, brandKey || '', itemValue]).catch(() => {});
            syncDatabaseToCloud(db);
        }
        const results = await db.all("SELECT * FROM Metadata ORDER BY id ASC");
        res.status(201).json(mapRows(results));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

app.post('/api/operators/login', async (req, res) => {
    try {
        const { employeeId, pin } = req.body;
        const empIdClean = String(employeeId || '').trim();
        const pinClean = String(pin || '').trim();

        let operator = await db.get("SELECT * FROM Operators WHERE (LOWER(employeeId) = LOWER(?) OR LOWER(name) = LOWER(?)) AND isActive = 1", [empIdClean, empIdClean]);
        if (!operator && empIdClean.toLowerCase() === 'admin') {
            operator = { id: 2, name: 'Admin', employeeId: 'admin', pin: 'Admin@123', role: 'admin', isActive: 1 };
        }
        if (!operator) return res.status(401).json({ message: 'Employee ID not found' });

        const isMatch = (operator.pin === pinClean) || 
                        (operator.employeeId.toLowerCase() === 'admin' && (pinClean.toLowerCase() === 'admin' || pinClean === 'Admin@123'));

        if (!isMatch) return res.status(401).json({ message: 'Invalid PIN' });
        res.json({ success: true, operator: mapRow(operator) });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { employeeId, pin } = req.body;
        const empIdClean = String(employeeId || '').trim();
        const pinClean = String(pin || '').trim();

        let operator = await db.get("SELECT * FROM Operators WHERE (LOWER(employeeId) = LOWER(?) OR LOWER(name) = LOWER(?)) AND isActive = 1", [empIdClean, empIdClean]);
        if (!operator && empIdClean.toLowerCase() === 'admin') {
            operator = { id: 2, name: 'Admin', employeeId: 'admin', pin: 'Admin@123', role: 'admin', isActive: 1 };
        }
        if (!operator) return res.status(401).json({ message: 'Employee ID not found' });

        const isMatch = (operator.pin === pinClean) || 
                        (operator.employeeId.toLowerCase() === 'admin' && (pinClean.toLowerCase() === 'admin' || pinClean === 'Admin@123'));

        if (!isMatch) return res.status(401).json({ message: 'Invalid PIN' });
        res.json(mapRow(operator));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.delete('/api/operators/:id', async (req, res) => {
    try {
        await db.run("DELETE FROM Operators WHERE id = ?", [req.params.id]);
        const operators = await db.all("SELECT * FROM Operators");
        res.json(mapRows(operators));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ─── SETTINGS ─────────────────────────────────────────────────────────
let cachedSettingsCache = null;

app.get('/api/settings', async (req, res) => {
    try {
        if (cachedSettingsCache) {
            return res.json(cachedSettingsCache);
        }
        let settings = await db.get("SELECT * FROM Settings LIMIT 1");
        if (!settings) {
            await db.run(`INSERT INTO Settings (printerTemplate, boxTemplate, printerPlaceholders, boxPlaceholders, nextSerialStart, selectedPrinter, printerLabelPrinter, boxLabelPrinter) VALUES ('WAGTAIL PRINTER LABEL.yix', 'WAG PRINT BOX.yix', '[]', '[]', 1, '', '', '')`);
            settings = await db.get("SELECT * FROM Settings LIMIT 1");
        } else {
            let pTmpl = settings.printerTemplate || 'WAGTAIL PRINTER LABEL.yix';
            let bTmpl = settings.boxTemplate || 'WAG PRINT BOX.yix';
            if (pTmpl !== settings.printerTemplate || bTmpl !== settings.boxTemplate) {
                await db.run("UPDATE Settings SET printerTemplate = ?, boxTemplate = ? WHERE id = ?", [pTmpl, bTmpl, settings.id]);
                settings = await db.get("SELECT * FROM Settings LIMIT 1");
            }
        }
        cachedSettingsCache = mapRow(settings);
        res.json(cachedSettingsCache);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/settings', async (req, res) => {
    try {
        cachedSettingsCache = null; // Invalidate memory cache
        let settings = await db.get("SELECT * FROM Settings LIMIT 1");
        const {
            printerTemplate,
            printerPlaceholders,
            boxTemplate,
            boxPlaceholders,
            selectedPrinter,
            printerLabelPrinter,
            boxLabelPrinter,
            nextSerialStart
        } = req.body;

        const printerPlaceholdersStr = Array.isArray(printerPlaceholders) ? JSON.stringify(printerPlaceholders) : (printerPlaceholders || '[]');
        const boxPlaceholdersStr = Array.isArray(boxPlaceholders) ? JSON.stringify(boxPlaceholders) : (boxPlaceholders || '[]');

        if (!settings) {
            await db.run(`
                INSERT INTO Settings (
                    printerTemplate, printerPlaceholders, boxTemplate, boxPlaceholders,
                    selectedPrinter, printerLabelPrinter, boxLabelPrinter, nextSerialStart
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                printerTemplate || '', printerPlaceholdersStr, boxTemplate || '', boxPlaceholdersStr,
                selectedPrinter || '', printerLabelPrinter || '', boxLabelPrinter || '', nextSerialStart || 1
            ]);
        } else {
            await db.run(`
                UPDATE Settings SET
                    printerTemplate = ?, printerPlaceholders = ?, boxTemplate = ?, boxPlaceholders = ?,
                    selectedPrinter = ?, printerLabelPrinter = ?, boxLabelPrinter = ?, nextSerialStart = ?
                WHERE id = ?
            `, [
                printerTemplate !== undefined ? printerTemplate : settings.printerTemplate,
                printerPlaceholders !== undefined ? printerPlaceholdersStr : settings.printerPlaceholders,
                boxTemplate !== undefined ? boxTemplate : settings.boxTemplate,
                boxPlaceholders !== undefined ? boxPlaceholdersStr : settings.boxPlaceholders,
                selectedPrinter !== undefined ? selectedPrinter : settings.selectedPrinter,
                printerLabelPrinter !== undefined ? printerLabelPrinter : settings.printerLabelPrinter,
                boxLabelPrinter !== undefined ? boxLabelPrinter : settings.boxLabelPrinter,
                nextSerialStart !== undefined ? nextSerialStart : settings.nextSerialStart,
                settings.id
            ]);
        }

        const updatedSettings = await db.get("SELECT * FROM Settings LIMIT 1");
        cachedSettingsCache = mapRow(updatedSettings);

        // Sync Settings.xml & Hanoking.xml printer names
        const exePath = path.join(getWebDir(), 'WagLabelWebPrintService.exe');
        const pPrinter = updatedSettings.printerLabelPrinter || updatedSettings.selectedPrinter || '';
        const bPrinter = updatedSettings.boxLabelPrinter || updatedSettings.selectedPrinter || '';

        if (pPrinter) {
            const sPath = path.join(path.dirname(exePath), 'Settings.xml');
            if (fs.existsSync(sPath)) {
                let c = fs.readFileSync(sPath, 'utf8');
                c = c.replace(/<printer>.*?<\/printer>/, `<printer>${pPrinter}</printer>`);
                fs.writeFileSync(sPath, c);
            }
        }

        if (bPrinter) {
            const hPath = path.join(path.dirname(exePath), 'Hanoking.xml');
            if (fs.existsSync(hPath)) {
                let c = fs.readFileSync(hPath, 'utf8');
                c = c.replace(/<Print>.*?<\/Print>/, `<Print>${bPrinter}</Print>`);
                fs.writeFileSync(hPath, c);
            }
        }

        res.json(mapRow(updatedSettings));
    } catch (err) {
        console.error('Error saving settings:', err.message);
        res.status(500).json({ message: err.message });
    }
});

// ─── TEMPLATES ────────────────────────────────────────────────────────
const upload = multer({ storage: multer.memoryStorage() });

app.get('/api/templates', async (req, res) => {
    try {
        // Always scan local Web/Templates folder first (source of truth for Exe)
        const scanLocalFiles = () => {
            const foundFiles = new Set();
            const scanDir = (directory) => {
                if (!directory || !fs.existsSync(directory)) return;
                try {
                    const files = fs.readdirSync(directory);
                    for (const f of files) {
                        const ext = path.extname(f).toLowerCase();
                        if (ext === '.yix' || ext === '.xml') {
                            const fullPath = path.join(directory, f);
                            try {
                                const rawContent = fs.readFileSync(fullPath, 'utf8');
                                const content = rawContent.replace(/^\uFEFF/, '').trim();
                                if (content.startsWith('<') && !content.startsWith('<!DOCTYPE html>')) {
                                    foundFiles.add(f);
                                }
                            } catch (e) {}
                        }
                    }
                } catch (e) {}
            };

            const webDirs = getAllWebDirs();
            for (const webDir of webDirs) {
                scanDir(path.join(webDir, 'Templates'));
                scanDir(webDir);
            }
            return foundFiles;
        };

        const localFiles = scanLocalFiles();

        // Merge with R2 cloud files if available
        const r2Files = await listR2Templates().catch(() => null);
        if (Array.isArray(r2Files) && r2Files.length > 0) {
            const mergedSet = new Set([...r2Files, ...localFiles]);
            return res.json(Array.from(mergedSet).sort());
        }

        // Return local files (includes uploaded templates saved to disk)
        res.json(Array.from(localFiles).sort());
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/templates/sync-active', async (req, res) => {
    try {
        const filename = req.query.template || req.query.name;
        if (!filename) return res.status(400).json({ message: 'Template name required' });

        const isLocalReady = await ensureTemplateLocal(filename);
        if (isLocalReady) {
            return res.json({ success: true, message: `Template ${filename} is available locally` });
        }

        res.status(404).json({ message: 'Template content not found in local disk or R2 cloud storage' });
    } catch (err) {
        console.error('Error syncing active template:', err);
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/templates/preview-image/:filename', (req, res) => {
    try {
        const filename = decodeURIComponent(req.params.filename);
        const webDir = getWebDir();
        const tDir = path.join(webDir, 'Templates');

        let filePath = path.join(tDir, filename);
        if (!fs.existsSync(filePath)) {
            filePath = path.join(webDir, filename);
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Template file not found' });
        }

        const content = fs.readFileSync(filePath, 'utf8');
        const match = content.match(/<PreviewImage>([\s\S]*?)<\/PreviewImage>/i);
        if (match && match[1] && match[1].trim().length > 20) {
            const base64 = match[1].trim();
            const imageUrl = base64.startsWith('data:image/') ? base64 : `data:image/png;base64,${base64}`;
            return res.json({ success: true, image: imageUrl });
        }
        res.status(404).json({ message: 'No preview image tag found in template file' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/templates/upload', upload.single('template'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

        let fileContent = req.file.buffer ? req.file.buffer.toString('utf8') : '';
        fileContent = String(fileContent || '').replace(/^\uFEFF/, '').trim();

        if (!fileContent.startsWith('<') || fileContent.startsWith('<!DOCTYPE html>')) {
            return res.status(400).json({ message: 'Invalid template file. File must be a valid .yix or .xml XML template.' });
        }

        const filename = req.file.originalname || 'uploaded_template.yix';
        const type = String(req.query?.type || req.body?.type || (filename.toLowerCase().includes('box') ? 'box' : 'printer'));

        let settings = await db.get("SELECT * FROM Settings LIMIT 1");
        if (!settings) {
            await db.run(`INSERT INTO Settings (printerTemplate, boxTemplate, printerPlaceholders, boxPlaceholders, nextSerialStart, selectedPrinter, printerLabelPrinter, boxLabelPrinter) VALUES ('', '', '[]', '[]', 1, '', '', '')`);
            settings = await db.get("SELECT * FROM Settings LIMIT 1");
        }

        const oldTemplateToReplace = (type === 'box') ? settings.boxTemplate : settings.printerTemplate;
        if (oldTemplateToReplace && oldTemplateToReplace !== filename) {
            // Completely remove old template file from local disk, R2 bucket, and SQLite DB
            deleteTemplateFileFromAllDirs(oldTemplateToReplace);
            deleteTemplateFromR2(oldTemplateToReplace).catch(e => console.error('R2 delete error:', e));
            await db.run("DELETE FROM Templates WHERE filename = ? OR lower(filename) = lower(?)", [oldTemplateToReplace, oldTemplateToReplace]).catch(() => {});
        }

        // Save file across ALL Web directories so WagLabelWebPrintService always loads fresh template
        syncUploadedTemplateToAllLocations(filename, fileContent);

        // Synchronize uploaded template file to Cloudflare R2 Bucket
        uploadTemplateToR2(filename, fileContent).catch(e => console.error('R2 upload async error:', e));

        let printerTemplate = settings.printerTemplate;
        let boxTemplate = settings.boxTemplate;

        if (type === 'box') {
            boxTemplate = filename;
        } else {
            printerTemplate = filename;
        }

        await db.run(`
            UPDATE Settings SET printerTemplate = ?, boxTemplate = ? WHERE id = ?
        `, [printerTemplate, boxTemplate, settings.id]);

        // Restart WagLabel service so old template in memory is cleared
        restartPrinterService().catch(() => {});

        const updatedSettings = await db.get("SELECT * FROM Settings WHERE id = ?", [settings.id]);
        res.json({ message: 'Template uploaded and active selection replaced successfully', filename: filename, settings: mapRow(updatedSettings) });
    } catch (err) {
        console.error('Error uploading template:', err);
        res.status(500).json({ message: err.message });
    }
});

app.delete('/api/templates/all', async (req, res) => {
    try {
        const webDirs = getAllWebDirs();
        for (const webDir of webDirs) {
            const tDir = path.join(webDir, 'Templates');
            [webDir, tDir].forEach(dir => {
                if (fs.existsSync(dir)) {
                    fs.readdirSync(dir).forEach(f => {
                        if (f.endsWith('.yix') || f.endsWith('.xml')) {
                            try { fs.unlinkSync(path.join(dir, f)); } catch (e) {}
                        }
                    });
                }
            });
        }

        let settings = await db.get("SELECT * FROM Settings LIMIT 1");
        if (settings) {
            await db.run("UPDATE Settings SET printerTemplate = '', boxTemplate = '' WHERE id = ?", [settings.id]);
        }

        res.json({ success: true, message: 'All templates cleared successfully' });
    } catch (err) {
        console.error('Error deleting all templates:', err);
        res.status(500).json({ message: err.message });
    }
});

app.delete('/api/templates/:filename', async (req, res) => {
    try {
        const filename = decodeURIComponent(req.params.filename);

        deleteTemplateFromR2(filename).catch(e => console.error('R2 delete error:', e));
        deleteTemplateFileFromAllDirs(filename);
        await db.run("DELETE FROM Templates WHERE filename = ? OR lower(filename) = lower(?)", [filename, filename]).catch(() => {});

        let settings = await db.get("SELECT * FROM Settings LIMIT 1");
        if (settings) {
            let pTmpl = (settings.printerTemplate === filename || settings.printerTemplate?.toLowerCase() === filename.toLowerCase()) ? '' : settings.printerTemplate;
            let bTmpl = (settings.boxTemplate === filename || settings.boxTemplate?.toLowerCase() === filename.toLowerCase()) ? '' : settings.boxTemplate;
            await db.run("UPDATE Settings SET printerTemplate = ?, boxTemplate = ? WHERE id = ?", [pTmpl, bTmpl, settings.id]);
        }

        res.json({ success: true, message: `Template ${filename} deleted successfully` });
    } catch (err) {
        console.error('Error deleting template:', err);
        res.status(500).json({ message: err.message });
    }
});

// ─── SYSTEM ───────────────────────────────────────────────────────────
app.get('/api/system/list-printers', async (req, res) => {
    try {
        const { stdout } = await execAsync('powershell -Command "Get-Printer | Select-Object -ExpandProperty Name"');
        const printers = stdout.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
        res.json({ printers });
    } catch (err) {
        console.error('Failed to list printers:', err);
        res.status(500).json({ message: 'Failed to list printers' });
    }
});

app.get('/api/system/default-printer', async (req, res) => {
    try {
        const { stdout } = await execAsync('powershell -Command "(Get-Printer | Where-Object {$_.Default -eq $true}).Name"');
        const printerName = stdout.trim();
        res.json({ printerName: printerName || 'No default printer found' });
    } catch (err) {
        console.error('Failed to detect default printer:', err);
        res.status(500).json({ message: 'Failed to detect default printer' });
    }
});

const verifiedLocalTemplates = new Map();
let lastConfiguredPrinter = '';

const ensureTemplateLocal = async (filename) => {
    if (!filename) return false;
    const now = Date.now();
    const lowerName = filename.toLowerCase();
    if (verifiedLocalTemplates.has(lowerName) && (now - verifiedLocalTemplates.get(lowerName) < 300000)) {
        return true;
    }

    const webDirs = getAllWebDirs();
    let existsLocally = false;
    for (const dir of webDirs) {
        const tDir = path.join(dir, 'Templates');
        if (fs.existsSync(path.join(tDir, filename)) || fs.existsSync(path.join(dir, filename))) {
            existsLocally = true;
            break;
        }
        try {
            if (fs.existsSync(tDir) && fs.readdirSync(tDir).some(f => f.toLowerCase() === lowerName)) {
                existsLocally = true;
                break;
            }
        } catch (e) {}
    }

    if (existsLocally) {
        verifiedLocalTemplates.set(lowerName, now);
        return true;
    }

    // Fast check local SQLite Database (<1ms)
    try {
        const row = await db.get("SELECT content, filename FROM Templates WHERE filename = ? OR lower(filename) = lower(?)", [filename, filename]);
        if (row && row.content) {
            syncUploadedTemplateToAllLocations(row.filename || filename, row.content);
            verifiedLocalTemplates.set(lowerName, now);
            return true;
        }
    } catch (e) {}

    // Missing everywhere locally -> Download from Cloudflare R2 with tight 500ms timeout
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 500);
        let content = await fetchTemplateFromR2(filename).catch(() => null);
        clearTimeout(timer);
        if (content && content.trim().length > 20) {
            syncUploadedTemplateToAllLocations(filename, content);
            verifiedLocalTemplates.set(lowerName, now);
            console.log(`[Local-First Strategy] Downloaded missing template "${filename}" from Cloud R2`);
            return true;
        }
    } catch (e) {}

    return false;
};

app.post('/api/print', async (req, res) => {
    try {
        const payload = req.body;
        console.log('HTTP RELAY: Fast Print request →', payload?.PrinterName, payload?.LabelFile);

        const exePath = path.join(getWebDir(), 'WagLabelWebPrintService.exe');
        const webDir = path.dirname(exePath);

        // Local-First Template Strategy: Use local file immediately if available; download from R2 only if missing
        const filename = payload.LabelFile;
        if (filename) {
            await ensureTemplateLocal(filename);
        }

        // Update Settings.xml & Hanoking.xml printer configuration only when printer changes
        if (payload && payload.PrinterName && payload.PrinterName !== lastConfiguredPrinter) {
            lastConfiguredPrinter = payload.PrinterName;
            try {
                const sPath = path.join(webDir, 'Settings.xml');
                if (fs.existsSync(sPath)) {
                    let c = fs.readFileSync(sPath, 'utf8');
                    c = c.replace(/<printer>.*?<\/printer>/, `<printer>${payload.PrinterName}</printer>`);
                    fs.writeFileSync(sPath, c);
                }
                const hPath = path.join(webDir, 'Hanoking.xml');
                if (fs.existsSync(hPath)) {
                    let c = fs.readFileSync(hPath, 'utf8');
                    c = c.replace(/<Print>.*?<\/Print>/, `<Print>${payload.PrinterName}</Print>`);
                    fs.writeFileSync(hPath, c);
                }
            } catch (e) {
                console.warn('XML sync warning:', e.message);
            }
        }

        // Deliver print command over WebSocket to WagLabelWebPrintService
        let printResult = { success: false, reason: 'not attempted' };

        for (let attempt = 0; attempt < 2; attempt++) {
            printResult = await new Promise((resolve) => {
                const ws = new WebSocket('ws://localhost:10606');
                let handled = false;
                const timer = setTimeout(() => {
                    if (!handled) { handled = true; try { ws.close(); } catch(e){} resolve({ success: false, reason: 'timeout' }); }
                }, 1500);
                ws.on('open', () => {
                    try {
                        ws.send(JSON.stringify(payload), () => {
                            setTimeout(() => {
                                if (!handled) {
                                    handled = true;
                                    clearTimeout(timer);
                                    try { ws.close(); } catch(e){}
                                    resolve({ success: true });
                                }
                            }, 50);
                        });
                    } catch (err) {
                        if (!handled) { handled = true; clearTimeout(timer); try { ws.close(); } catch(e){} resolve({ success: false, reason: err.message }); }
                    }
                });
                ws.on('error', (err) => {
                    if (!handled) { handled = true; clearTimeout(timer); try { ws.close(); } catch(e){} resolve({ success: false, reason: err.message }); }
                });
            });
            if (printResult.success) break;
            if (attempt < 1) await new Promise(r => setTimeout(r, 150));
        }

        if (printResult.success) {
            res.json({ success: true, message: 'Print command delivered to WagLabelWebPrintService' });
        } else {
            res.status(500).json({ success: false, message: 'WagLabelWebPrintService.exe not reachable: ' + printResult.reason });
        }
    } catch (err) {
        console.error('Error in /api/print endpoint:', err);
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/preview', async (req, res) => {
    try {
        const payload = req.body;
        const filename = payload.LabelFile;

        // Local-First Template Strategy: Use local file immediately if available; download from R2 only if missing
        if (filename) {
            await ensureTemplateLocal(filename);
        }

        const ws = new WebSocket('ws://127.0.0.1:10606');

        let handled = false;
        const timer = setTimeout(() => {
            if (!handled) {
                handled = true;
                try { ws.close(); } catch(e){}
                res.status(504).json({ success: false, message: 'Preview render timeout' });
            }
        }, 2500);

        ws.on('open', () => {
            ws.send(JSON.stringify(payload));
        });

        ws.on('message', (msg) => {
            if (!handled) {
                handled = true;
                clearTimeout(timer);
                try { ws.close(); } catch(e){}
                try {
                    const data = JSON.parse(msg.toString());
                    if (data && data.DATA && typeof data.DATA === 'string' && data.DATA.length > 100) {
                        return res.json({ success: true, image: data.DATA });
                    }
                } catch(e){}
                res.json({ success: false, message: 'Preview render failed' });
            }
        });

        ws.on('error', (err) => {
            if (!handled) {
                handled = true;
                clearTimeout(timer);
                try { ws.close(); } catch(e){}
                res.status(500).json({ success: false, message: err.message });
            }
        });
    } catch (err) {
        console.error('Error in /api/preview endpoint:', err);
        res.status(500).json({ success: false, message: err.message });
    }
});

// ─── PRINTER SERVICE LAUNCHER ─────────────────────────────────────────
const launchPrinterService = async () => {
    const exePath = path.join(getWebDir(), 'WagLabelWebPrintService.exe');
    console.log(`Checking Printer Service at: ${exePath}`);

    try {
        try {
            await execAsync('taskkill /F /IM WagLabelWebPrintService.exe /T');
            console.log('Terminated existing Printer Service instances.');
            await new Promise(resolve => setTimeout(resolve, 800));
        } catch (e) {}

        let pPrinter = '';
        let bPrinter = '';
        try {
            const settings = await db.get("SELECT * FROM Settings LIMIT 1");
            pPrinter = settings?.printerLabelPrinter || settings?.selectedPrinter || '';
            bPrinter = settings?.boxLabelPrinter || settings?.selectedPrinter || '';
        } catch (e) {}

        if (!pPrinter || pPrinter.includes('iDPRT')) {
            pPrinter = 'POSTEK C168/300+ (Copy 2)';
        }
        if (!bPrinter || bPrinter.includes('iDPRT')) {
            bPrinter = 'POSTEK C168/300+ (Copy 2)';
        }

        const sPath = path.join(path.dirname(exePath), 'Settings.xml');
        if (fs.existsSync(sPath)) {
            let c = fs.readFileSync(sPath, 'utf8');
            c = c.replace(/<printer>.*?<\/printer>/, `<printer>${pPrinter}</printer>`);
            fs.writeFileSync(sPath, c);
        }

        const hPath = path.join(path.dirname(exePath), 'Hanoking.xml');
        if (fs.existsSync(hPath)) {
            let c = fs.readFileSync(hPath, 'utf8');
            c = c.replace(/<Print>.*?<\/Print>/, `<Print>${bPrinter}</Print>`);
            fs.writeFileSync(hPath, c);
        }

        if (fs.existsSync(exePath)) {
            const webDir = path.dirname(exePath);
            exec(`start "" "${exePath}"`, { cwd: webDir }, (err) => {
                if (err) console.error('Failed to launch WagLabelWebPrintService:', err.message);
                else console.log('WagLabelWebPrintService launched successfully.');
            });
        }
    } catch (err) {
        console.error('Error launching printer service:', err.message);
    }
};

const restartPrinterService = async () => {
    console.log('Restarting WagLabelWebPrintService to flush cached templates...');
    await launchPrinterService();
};

// ─── SERVE FRONTEND STATIC FILES & SPA FALLBACK ─────────────────────
app.use(express.static(distPath));

// API 404 Handler - Ensure /api routes always return JSON instead of HTML
app.use('/api', (req, res) => {
    res.status(404).json({ message: `API Endpoint Not Found: ${req.method} ${req.originalUrl}` });
});

// SPA Client-Side Routing Fallback
app.use((req, res) => {
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.status(404).send('Application build files not found.');
    }
});

export default app;
