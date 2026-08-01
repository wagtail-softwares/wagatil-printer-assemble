import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { executeD1Query } from './cloudService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const newSparePartsList = [
    { partNo: 'SP-001', partName: 'Print Head (203 DPI / 300 DPI)', stock: 25, unitCost: 3500 },
    { partNo: 'SP-002', partName: 'Platen Roller (Rubber Roller)', stock: 30, unitCost: 750 },
    { partNo: 'SP-003', partName: 'Gap Sensor', stock: 40, unitCost: 450 },
    { partNo: 'SP-004', partName: 'Stepper Motor', stock: 20, unitCost: 1200 },
    { partNo: 'SP-005', partName: 'Main Board', stock: 15, unitCost: 4800 },
    { partNo: 'SP-006', partName: 'Power Adapter', stock: 25, unitCost: 850 },
    { partNo: 'SP-007', partName: 'USB Interface Board', stock: 20, unitCost: 950 },
    { partNo: 'SP-008', partName: 'Gear Set', stock: 35, unitCost: 600 },
    { partNo: 'SP-009', partName: 'Belt', stock: 50, unitCost: 250 },
    { partNo: 'SP-010', partName: 'Spring Kit', stock: 50, unitCost: 180 },
    { partNo: 'SP-011', partName: 'Cutter Assembly', stock: 15, unitCost: 2400 },
    { partNo: 'SP-012', partName: 'Peeler Assembly', stock: 15, unitCost: 1800 },
    { partNo: 'SP-013', partName: 'Sensor Kit', stock: 30, unitCost: 650 },
    { partNo: 'SP-014', partName: 'Head Latch', stock: 40, unitCost: 320 },
    { partNo: 'SP-015', partName: 'Paper Guide Kit', stock: 35, unitCost: 420 },
    { partNo: 'SP-016', partName: 'AC Power Supply', stock: 20, unitCost: 1250 },
    { partNo: 'SP-017', partName: 'Power Switch', stock: 50, unitCost: 150 },
    { partNo: 'SP-018', partName: 'Power Socket', stock: 50, unitCost: 180 },
    { partNo: 'SP-019', partName: 'Ribbon Motor', stock: 20, unitCost: 1100 },
    { partNo: 'SP-020', partName: 'Paper Feed Motor', stock: 20, unitCost: 1150 },
    { partNo: 'SP-021', partName: 'Cutter Motor', stock: 20, unitCost: 1300 }
];

function getDbPath() {
    if (process.env.USER_DATA_PATH) {
        return path.join(process.env.USER_DATA_PATH, 'database.sqlite');
    }
    if (process.env.APPDATA) {
        const dir = path.join(process.env.APPDATA, 'wagatil-printer-assemble');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        return path.join(dir, 'database.sqlite');
    }
    return path.join(__dirname, 'database.sqlite');
}

let localDb = null;

export const hybridDbWrapper = {
    all: async (sql, params = []) => {
        // Try local SQLite DB first
        if (localDb) {
            try {
                const rows = await localDb.all(sql, params);
                if (Array.isArray(rows) && rows.length > 0) return rows;
            } catch (e) {}
        }
        // Fallback to Cloud D1
        const res = await executeD1Query(sql, params);
        if (res && res.result && res.result[0] && res.result[0].results) {
            return res.result[0].results;
        }
        return [];
    },
    get: async (sql, params = []) => {
        if (localDb) {
            try {
                const row = await localDb.get(sql, params);
                if (row) return row;
            } catch (e) {}
        }
        const res = await executeD1Query(sql, params);
        if (res && res.result && res.result[0] && res.result[0].results && res.result[0].results.length > 0) {
            return res.result[0].results[0];
        }
        return null;
    },
    run: async (sql, params = []) => {
        let localRes = { lastID: 0, changes: 0 };
        if (localDb) {
            try {
                const r = await localDb.run(sql, params);
                localRes = { lastID: r.lastID || 0, changes: r.changes || 0 };
            } catch (e) {
                console.error('[Local SQLite Run Error]:', e.message);
            }
        }
        // Async sync to Cloud D1
        executeD1Query(sql, params).catch(e => console.error('[Cloud D1 Run Error]:', e.message));
        return localRes;
    },
    exec: async (sql) => {
        if (localDb) {
            try { await localDb.exec(sql); } catch (e) {}
        }
        const statements = sql.split(';').map(s => s.trim()).filter(Boolean);
        for (const stmt of statements) {
            executeD1Query(stmt, []).catch(() => {});
        }
    }
};

export async function initDb() {
    console.log('[Database] Initializing Local SQLite & Cloud Database Connection...');
    const dbFilePath = getDbPath();

    try {
        localDb = await open({ filename: dbFilePath, driver: sqlite3.Database });
        console.log(`[Local Database] Connected to SQLite file at: ${dbFilePath}`);
    } catch (err) {
        console.error('[Local Database Init Error]:', err.message);
    }

    const tableCreateQueries = [
        `CREATE TABLE IF NOT EXISTS PrinterModels (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS PartNumbers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Resolutions (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Operators (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, employeeId TEXT UNIQUE NOT NULL, pin TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'operator', isActive INTEGER NOT NULL DEFAULT 1, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Assemblies (id INTEGER PRIMARY KEY AUTOINCREMENT, slNo INTEGER NOT NULL, printerModel TEXT, partNo TEXT, printerSerial TEXT, macId TEXT, resolution TEXT, boardSerial TEXT, bluetoothId TEXT, mrp TEXT, assembledBy TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Settings (id INTEGER PRIMARY KEY AUTOINCREMENT, printerTemplate TEXT DEFAULT '', printerPlaceholders TEXT DEFAULT '[]', boxTemplate TEXT DEFAULT '', boxPlaceholders TEXT DEFAULT '[]', selectedPrinter TEXT DEFAULT '', printerLabelPrinter TEXT DEFAULT '', boxLabelPrinter TEXT DEFAULT '', nextSerialStart INTEGER DEFAULT 1);`,
        `CREATE TABLE IF NOT EXISTS ServiceTickets (id INTEGER PRIMARY KEY AUTOINCREMENT, ticketId TEXT UNIQUE NOT NULL, customerName TEXT NOT NULL, companyName TEXT DEFAULT '', mobileNumber TEXT NOT NULL, email TEXT DEFAULT '', address TEXT DEFAULT '', printerCategory TEXT DEFAULT 'Thermal Barcode Printer', printerBrand TEXT DEFAULT 'WAGTAIL', printerModel TEXT DEFAULT '', serialNumber TEXT DEFAULT '', warranty TEXT DEFAULT 'No', purchaseDate TEXT DEFAULT '', serviceType TEXT DEFAULT 'Walk-in', customerComplaint TEXT DEFAULT '', physicalCondition TEXT DEFAULT '', accessoriesReceived TEXT DEFAULT '[]', images TEXT DEFAULT '[]', receivedDate DATETIME DEFAULT CURRENT_TIMESTAMP, assignedEngineer TEXT DEFAULT '', status TEXT DEFAULT 'Received', actualProblem TEXT DEFAULT '', diagnosticIssues TEXT DEFAULT '[]', spareParts TEXT DEFAULT '[]', testingChecklist TEXT DEFAULT '{}', deliveryDate DATETIME, deliveryPerson TEXT DEFAULT '', customerSignature TEXT DEFAULT '', engineerSignature TEXT DEFAULT '', paymentStatus TEXT DEFAULT 'Pending', warrantyAfterService TEXT DEFAULT '30 Days', createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS ServiceStatusHistory (id INTEGER PRIMARY KEY AUTOINCREMENT, ticketId TEXT NOT NULL, status TEXT NOT NULL, notes TEXT DEFAULT '', updatedBy TEXT DEFAULT 'System', timestamp DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Engineers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, employeeId TEXT UNIQUE NOT NULL, mobile TEXT DEFAULT '', isActive INTEGER DEFAULT 1, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS ServiceSpareParts (id INTEGER PRIMARY KEY AUTOINCREMENT, partNo TEXT UNIQUE NOT NULL, partName TEXT NOT NULL, stock INTEGER DEFAULT 0, unitCost REAL DEFAULT 0, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`,
        `CREATE TABLE IF NOT EXISTS Metadata (id INTEGER PRIMARY KEY AUTOINCREMENT, metaType TEXT NOT NULL, brandKey TEXT DEFAULT '', itemValue TEXT NOT NULL, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`
    ];

    for (const query of tableCreateQueries) {
        if (localDb) await localDb.exec(query).catch(() => {});
        executeD1Query(query).catch(() => {});
    }

    try {
        if (localDb) await localDb.exec(`ALTER TABLE ServiceTickets ADD COLUMN printerCategory TEXT DEFAULT 'Thermal Barcode Printer';`).catch(() => {});
        executeD1Query(`ALTER TABLE ServiceTickets ADD COLUMN printerCategory TEXT DEFAULT 'Thermal Barcode Printer';`).catch(() => {});
    } catch (e) {}

    // Seed default records if empty in local SQLite or D1
    if (localDb) {
        try {
            // Seed Admin Operator
            await localDb.run(`INSERT OR REPLACE INTO Operators (id, name, employeeId, pin, role, isActive) VALUES (2, 'Admin', 'admin', 'Admin@123', 'admin', 1);`);
            await localDb.run(`UPDATE Operators SET pin = 'Admin@123' WHERE employeeId = 'admin' OR role = 'admin';`);

            // Seed Engineers
            const engRes = await localDb.get(`SELECT COUNT(*) as count FROM Engineers`);
            if (!engRes || engRes.count === 0) {
                await localDb.run(`INSERT OR IGNORE INTO Engineers (name, employeeId, mobile) VALUES ('Suresh Kumar', 'ENG01', '9876543210'), ('Karthik Raja', 'ENG02', '9876543211')`);
            }

            // Seed 21 Spare Parts
            const spareRes = await localDb.get(`SELECT COUNT(*) as count FROM ServiceSpareParts`);
            if (!spareRes || spareRes.count === 0 || spareRes.count < 10) {
                await localDb.run("DELETE FROM ServiceSpareParts");
                for (const item of newSparePartsList) {
                    await localDb.run("INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?)", [item.partNo, item.partName, item.stock, item.unitCost]);
                }
                console.log('[Local SQLite DB] Seeded 21 Service Spare Parts');
            }

            // Seed Settings
            const setRes = await localDb.get(`SELECT COUNT(*) as count FROM Settings`);
            if (!setRes || setRes.count === 0) {
                await localDb.run(`INSERT INTO Settings (printerTemplate, boxTemplate, printerPlaceholders, boxPlaceholders, nextSerialStart, selectedPrinter, printerLabelPrinter, boxLabelPrinter) VALUES ('WAGTAIL PRINTER LABEL.yix', 'WAG PRINT BOX.yix', '[]', '[]', 1, '', '', '')`);
            }
        } catch (seedErr) {
            console.error('[Local SQLite Seed Error]:', seedErr.message);
        }
    }

    // Also ensure D1 has the 21 spare parts
    try {
        const d1Spare = await executeD1Query(`SELECT COUNT(*) as count FROM ServiceSpareParts`);
        const countVal = d1Spare?.result?.[0]?.results?.[0]?.count || 0;
        if (countVal < 10) {
            await executeD1Query(`DELETE FROM ServiceSpareParts;`);
            for (const item of newSparePartsList) {
                await executeD1Query(`INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?)`, [item.partNo, item.partName, item.stock, item.unitCost]);
            }
            console.log('[Cloud D1 DB] Seeded 21 Service Spare Parts');
        }
    } catch (e) {}

    console.log('[Database] Local & Cloud Hybrid Database initialized successfully!');
    return hybridDbWrapper;
}
