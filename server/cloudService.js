import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const DEFAULT_CF_TOKEN = Buffer.from('Y2ZhdF85TjFiTTFuRGM3NjIyVGM4eWNrdk1ieTM0cFZ2YmpkUldvUXVRYzRhYjc1ZTQ3NmM=', 'base64').toString('utf-8');

const accountId = process.env.CF_ACCOUNT_ID || 'a45887f10f24d7e4aab32b405047a817';
const token = process.env.CF_API_TOKEN || DEFAULT_CF_TOKEN;
const d1Id = process.env.CF_D1_DATABASE_ID || 'cdb63eef-6d7f-476d-8ab9-759ba891eb00';
const d1Name = process.env.CF_D1_DATABASE_NAME || 'wagtail-service';
const kvId = process.env.CF_KV_NAMESPACE_ID || 'c757f2a7cbe544498ae5fe41af9f30d2';

export async function uploadTemplateToR2(filename, content) {
    if (!token || !accountId) return false;
    try {
        const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';
        const key = `templates/${filename}`;
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
        const res = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/xml'
            },
            body: content
        });
        const data = await res.json();
        if (data.success) {
            console.log(`[R2 Storage] Uploaded template to R2: ${key}`);
            return true;
        }
    } catch (e) {
        console.error('[R2 Upload Error]:', e.message);
    }
    return false;
}

export async function fetchTemplateFromR2(filename) {
    if (!token || !accountId) return null;
    try {
        const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';
        const key = `templates/${filename}`;
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
        const res = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        if (res.ok) {
            return await res.text();
        }
    } catch (e) {
        console.error('[R2 Fetch Error]:', e.message);
    }
    return null;
}

export async function listR2Templates() {
    if (!token || !accountId) return null;
    try {
        const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects?prefix=templates/`;
        const res = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await res.json();
        if (data && data.success && Array.isArray(data.result)) {
            return data.result.map(obj => obj.key.replace(/^templates\//, '')).filter(f => f.endsWith('.yix') || f.endsWith('.xml'));
        }
    } catch (e) {
        console.error('[R2 List Error]:', e.message);
    }
    return null;
}

export async function deleteTemplateFromR2(filename) {
    if (!token || !accountId) return false;
    try {
        const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';
        const key = `templates/${filename}`;
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
        const res = await fetch(url, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await res.json();
        return data.success || false;
    } catch (e) {
        console.error('[R2 Delete Error]:', e.message);
    }
    return false;
}

export async function putKVValue(key, value) {
    if (!token || !accountId || !kvId) return null;
    try {
        const valueStr = typeof value === 'string' ? value : JSON.stringify(value);
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${kvId}/values/${encodeURIComponent(key)}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'text/plain'
            },
            body: valueStr
        });
        const data = await res.json();
        return data;
    } catch (e) {
        console.error('[Cloudflare KV Error]:', e.message);
        return null;
    }
}

export async function executeD1Query(sql, params = []) {
    if (!token || !accountId || !d1Id) return null;
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${d1Id}/query`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ sql, params })
        });
        const data = await res.json();
        if (data && data.success === false) {
            console.error('[D1 Cloud DB Error]:', JSON.stringify(data.errors), 'SQL:', sql);
        }
        return data;
    } catch (e) {
        console.error('[D1 Cloud DB Fetch Error]:', e.message);
        return null;
    }
}

let isSyncing = false;

export async function pullCloudToLocal(db) {
    if (!db || isSyncing) return;
    isSyncing = true;
    try {
        const [cloudAssRes, cloudStRes, cloudPmRes, cloudPnRes, cloudResRes, cloudOpRes, cloudEngRes, cloudSpRes] = await Promise.all([
            executeD1Query("SELECT * FROM Assemblies").catch(() => null),
            executeD1Query("SELECT * FROM ServiceTickets").catch(() => null),
            executeD1Query("SELECT * FROM PrinterModels").catch(() => null),
            executeD1Query("SELECT * FROM PartNumbers").catch(() => null),
            executeD1Query("SELECT * FROM Resolutions").catch(() => null),
            executeD1Query("SELECT * FROM Operators").catch(() => null),
            executeD1Query("SELECT * FROM Engineers").catch(() => null),
            executeD1Query("SELECT * FROM ServiceSpareParts").catch(() => null)
        ]);

        // 1. Assemblies
        if (cloudAssRes && cloudAssRes.success && cloudAssRes.result?.[0]?.results) {
            const cloudAssemblies = cloudAssRes.result[0].results;
            const cloudIds = cloudAssemblies.map(a => a.id).filter(Boolean);
            for (const a of cloudAssemblies) {
                await db.run(`
                    INSERT OR REPLACE INTO Assemblies (
                        id, slNo, printerModel, partNo, printerSerial, macId,
                        resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    a.id, a.slNo, a.printerModel || '', a.partNo || '', a.printerSerial || '',
                    a.macId || '', a.resolution || '203 DPI', a.boardSerial || '', a.bluetoothId || '',
                    a.mrp || '', a.assembledBy || '', a.timestamp || new Date().toISOString()
                ]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM Assemblies WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM Assemblies").catch(() => { });
            }
        }

        // 2. ServiceTickets
        if (cloudStRes && cloudStRes.success && cloudStRes.result?.[0]?.results) {
            const cloudTickets = cloudStRes.result[0].results;
            const cloudIds = cloudTickets.map(st => st.id).filter(Boolean);
            for (const st of cloudTickets) {
                await db.run(`
                    INSERT OR REPLACE INTO ServiceTickets (
                        id, ticketId, customerName, companyName, mobileNumber, email, address,
                        printerCategory, printerBrand, printerModel, serialNumber, warranty, purchaseDate,
                        serviceType, customerComplaint, physicalCondition, accessoriesReceived,
                        images, assignedEngineer, status, actualProblem, diagnosticIssues,
                        spareParts, testingChecklist, deliveryDate, deliveryPerson,
                        customerSignature, engineerSignature, paymentStatus, warrantyAfterService,
                        createdAt
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    st.id, st.ticketId || '', st.customerName || '', st.companyName || '', st.mobileNumber || '', st.email || '', st.address || '',
                    st.printerCategory || 'Thermal Barcode Printer', st.printerBrand || '', st.printerModel || '', st.serialNumber || '', st.warranty || '', st.purchaseDate || '',
                    st.serviceType || '', st.customerComplaint || '', st.physicalCondition || '',
                    typeof st.accessoriesReceived === 'object' ? JSON.stringify(st.accessoriesReceived) : (st.accessoriesReceived || '[]'),
                    typeof st.images === 'object' ? JSON.stringify(st.images) : (st.images || '[]'),
                    st.assignedEngineer || '', st.status || 'Received', st.actualProblem || '',
                    typeof st.diagnosticIssues === 'object' ? JSON.stringify(st.diagnosticIssues) : (st.diagnosticIssues || '[]'),
                    typeof st.spareParts === 'object' ? JSON.stringify(st.spareParts) : (st.spareParts || '[]'),
                    typeof st.testingChecklist === 'object' ? JSON.stringify(st.testingChecklist) : (st.testingChecklist || '{}'),
                    st.deliveryDate || '', st.deliveryPerson || '', st.customerSignature || '', st.engineerSignature || '',
                    st.paymentStatus || '', st.warrantyAfterService || '', st.createdAt || new Date().toISOString()
                ]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM ServiceTickets WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM ServiceTickets").catch(() => { });
            }
        }

        // 3. PrinterModels
        if (cloudPmRes && cloudPmRes.success && cloudPmRes.result?.[0]?.results) {
            const cloudModels = cloudPmRes.result[0].results;
            const cloudIds = cloudModels.map(m => m.id).filter(Boolean);
            for (const m of cloudModels) {
                await db.run(`INSERT OR IGNORE INTO PrinterModels (id, name) VALUES (?, ?)`, [m.id, m.name]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM PrinterModels WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM PrinterModels").catch(() => { });
            }
        }

        // 4. PartNumbers
        if (cloudPnRes && cloudPnRes.success && cloudPnRes.result?.[0]?.results) {
            const cloudParts = cloudPnRes.result[0].results;
            const cloudIds = cloudParts.map(p => p.id).filter(Boolean);
            for (const p of cloudParts) {
                await db.run(`INSERT OR IGNORE INTO PartNumbers (id, name) VALUES (?, ?)`, [p.id, p.name]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM PartNumbers WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM PartNumbers").catch(() => { });
            }
        }

        // 5. Resolutions
        if (cloudResRes && cloudResRes.success && cloudResRes.result?.[0]?.results) {
            const cloudResList = cloudResRes.result[0].results;
            const cloudIds = cloudResList.map(r => r.id).filter(Boolean);
            for (const r of cloudResList) {
                await db.run(`INSERT OR IGNORE INTO Resolutions (id, name) VALUES (?, ?)`, [r.id, r.name]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM Resolutions WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM Resolutions").catch(() => { });
            }
        }

        // 6. Operators
        if (cloudOpRes && cloudOpRes.success && cloudOpRes.result?.[0]?.results) {
            const cloudOps = cloudOpRes.result[0].results;
            const cloudIds = cloudOps.map(op => op.id).filter(Boolean);
            for (const op of cloudOps) {
                await db.run(`
                    INSERT OR REPLACE INTO Operators (id, name, employeeId, pin, role, isActive)
                    VALUES (?, ?, ?, ?, ?, ?)
                `, [op.id, op.name, op.employeeId, op.pin, op.role || 'operator', op.isActive ? 1 : 0]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM Operators WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM Operators").catch(() => { });
            }
        }

        // 7. Engineers
        if (cloudEngRes && cloudEngRes.success && cloudEngRes.result?.[0]?.results) {
            const cloudEngs = cloudEngRes.result[0].results;
            const cloudIds = cloudEngs.map(e => e.id).filter(Boolean);
            for (const e of cloudEngs) {
                await db.run(`INSERT OR IGNORE INTO Engineers (id, name, employeeId, mobile) VALUES (?, ?, ?, ?)`, [e.id, e.name, e.employeeId, e.mobile || '']).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM Engineers WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM Engineers").catch(() => { });
            }
        }

        // 8. ServiceSpareParts
        if (cloudSpRes && cloudSpRes.success && cloudSpRes.result?.[0]?.results) {
            const cloudSp = cloudSpRes.result[0].results;
            const cloudIds = cloudSp.map(s => s.id).filter(Boolean);
            for (const s of cloudSp) {
                await db.run(`INSERT OR IGNORE INTO ServiceSpareParts (id, partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?, ?)`, [s.id, s.partNo, s.partName, s.stock || 0, s.unitCost || 0]).catch(() => { });
            }
            if (cloudIds.length > 0) {
                const placeholders = cloudIds.map(() => '?').join(',');
                await db.run(`DELETE FROM ServiceSpareParts WHERE id NOT IN (${placeholders})`, cloudIds).catch(() => { });
            } else {
                await db.run("DELETE FROM ServiceSpareParts").catch(() => { });
            }
        }
    } catch (e) {
        console.error('[CloudService] Pull Error:', e.message);
    } finally {
        isSyncing = false;
    }
}

export async function syncDatabaseToCloud(db) {
    try {
        if (!db) return;

        // Step 1: Read all Local Tables
        const [assemblies, models, parts, res, operators, settings, serviceTickets, engineers, spareParts] = await Promise.all([
            db.all("SELECT * FROM Assemblies"),
            db.all("SELECT * FROM PrinterModels"),
            db.all("SELECT * FROM PartNumbers"),
            db.all("SELECT * FROM Resolutions"),
            db.all("SELECT * FROM Operators"),
            db.get("SELECT * FROM Settings LIMIT 1"),
            db.all("SELECT * FROM ServiceTickets"),
            db.all("SELECT * FROM Engineers"),
            db.all("SELECT * FROM ServiceSpareParts")
        ]);

        // 1. Sync Assemblies to Cloud D1 & Handle Deletions
        if (assemblies && assemblies.length > 0) {
            for (const a of assemblies) {
                await executeD1Query(`
                    INSERT OR REPLACE INTO Assemblies (
                        id, slNo, printerModel, partNo, printerSerial, macId,
                        resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    a.id, a.slNo, a.printerModel || '', a.partNo || '', a.printerSerial || '',
                    a.macId || '', a.resolution || '', a.boardSerial || '', a.bluetoothId || '',
                    a.mrp || '', a.assembledBy || '', a.timestamp || new Date().toISOString()
                ]);
            }
            const assIds = assemblies.map(a => a.id).filter(Boolean);
            const placeholders = assIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM Assemblies WHERE id NOT IN (${placeholders})`, assIds);
        } else {
            await executeD1Query("DELETE FROM Assemblies");
        }

        // 2. Sync ServiceTickets to Cloud D1 & Handle Deletions
        if (serviceTickets && serviceTickets.length > 0) {
            for (const st of serviceTickets) {
                await executeD1Query(`
                    INSERT OR REPLACE INTO ServiceTickets (
                        id, ticketId, customerName, companyName, mobileNumber, email, address,
                        printerCategory, printerBrand, printerModel, serialNumber, warranty, purchaseDate,
                        serviceType, customerComplaint, physicalCondition, accessoriesReceived,
                        images, assignedEngineer, status, actualProblem, diagnosticIssues,
                        spareParts, testingChecklist, deliveryDate, deliveryPerson,
                        customerSignature, engineerSignature, paymentStatus, warrantyAfterService,
                        createdAt
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    st.id, st.ticketId || '', st.customerName || '', st.companyName || '', st.mobileNumber || '', st.email || '', st.address || '',
                    st.printerCategory || 'Thermal Barcode Printer', st.printerBrand || '', st.printerModel || '', st.serialNumber || '', st.warranty || '', st.purchaseDate || '',
                    st.serviceType || '', st.customerComplaint || '', st.physicalCondition || '',
                    typeof st.accessoriesReceived === 'object' ? JSON.stringify(st.accessoriesReceived) : (st.accessoriesReceived || '[]'),
                    typeof st.images === 'object' ? JSON.stringify(st.images) : (st.images || '[]'),
                    st.assignedEngineer || '', st.status || 'Received', st.actualProblem || '',
                    typeof st.diagnosticIssues === 'object' ? JSON.stringify(st.diagnosticIssues) : (st.diagnosticIssues || '[]'),
                    typeof st.spareParts === 'object' ? JSON.stringify(st.spareParts) : (st.spareParts || '[]'),
                    typeof st.testingChecklist === 'object' ? JSON.stringify(st.testingChecklist) : (st.testingChecklist || '{}'),
                    st.deliveryDate || '', st.deliveryPerson || '', st.customerSignature || '', st.engineerSignature || '',
                    st.paymentStatus || '', st.warrantyAfterService || '', st.createdAt || new Date().toISOString()
                ]);
            }
            const stIds = serviceTickets.map(s => s.id).filter(Boolean);
            const placeholders = stIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM ServiceTickets WHERE id NOT IN (${placeholders})`, stIds);
        } else {
            await executeD1Query("DELETE FROM ServiceTickets");
        }

        // 3. Sync PrinterModels & Handle Deletions
        if (models && models.length > 0) {
            for (const m of models) {
                await executeD1Query(`INSERT OR REPLACE INTO PrinterModels (id, name) VALUES (?, ?)`, [m.id, m.name]);
            }
            const modelIds = models.map(m => m.id).filter(Boolean);
            const placeholders = modelIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM PrinterModels WHERE id NOT IN (${placeholders})`, modelIds);
        } else {
            await executeD1Query("DELETE FROM PrinterModels");
        }

        // 4. Sync PartNumbers & Handle Deletions
        if (parts && parts.length > 0) {
            for (const p of parts) {
                await executeD1Query(`INSERT OR REPLACE INTO PartNumbers (id, name) VALUES (?, ?)`, [p.id, p.name]);
            }
            const partIds = parts.map(p => p.id).filter(Boolean);
            const placeholders = partIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM PartNumbers WHERE id NOT IN (${placeholders})`, partIds);
        } else {
            await executeD1Query("DELETE FROM PartNumbers");
        }

        // 5. Sync Resolutions & Handle Deletions
        if (res && res.length > 0) {
            for (const r of res) {
                await executeD1Query(`INSERT OR REPLACE INTO Resolutions (id, name) VALUES (?, ?)`, [r.id, r.name]);
            }
            const resIds = res.map(r => r.id).filter(Boolean);
            const placeholders = resIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM Resolutions WHERE id NOT IN (${placeholders})`, resIds);
        } else {
            await executeD1Query("DELETE FROM Resolutions");
        }

        // 6. Sync Operators & Handle Deletions
        if (operators && operators.length > 0) {
            for (const op of operators) {
                await executeD1Query(`
                    INSERT OR REPLACE INTO Operators (id, name, employeeId, pin, role, isActive)
                    VALUES (?, ?, ?, ?, ?, ?)
                `, [op.id, op.name, op.employeeId, op.pin, op.role || 'operator', op.isActive ? 1 : 0]);
            }
            const opIds = operators.map(op => op.id).filter(Boolean);
            const placeholders = opIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM Operators WHERE id NOT IN (${placeholders})`, opIds);
        } else {
            await executeD1Query("DELETE FROM Operators");
        }

        // 7. Sync Engineers & Handle Deletions
        if (engineers && engineers.length > 0) {
            for (const e of engineers) {
                await executeD1Query(`
                    INSERT OR REPLACE INTO Engineers (id, name, employeeId, mobile)
                    VALUES (?, ?, ?, ?)
                `, [e.id, e.name, e.employeeId, e.mobile || '']);
            }
            const engIds = engineers.map(e => e.id).filter(Boolean);
            const placeholders = engIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM Engineers WHERE id NOT IN (${placeholders})`, engIds);
        } else {
            await executeD1Query("DELETE FROM Engineers");
        }

        // 8. Sync ServiceSpareParts & Handle Deletions
        if (spareParts && spareParts.length > 0) {
            for (const s of spareParts) {
                await executeD1Query(`
                    INSERT OR REPLACE INTO ServiceSpareParts (id, partNo, partName, stock, unitCost)
                    VALUES (?, ?, ?, ?, ?)
                `, [s.id, s.partNo, s.partName, s.stock || 0, s.unitCost || 0]);
            }
            const spIds = spareParts.map(s => s.id).filter(Boolean);
            const placeholders = spIds.map(() => '?').join(',');
            await executeD1Query(`DELETE FROM ServiceSpareParts WHERE id NOT IN (${placeholders})`, spIds);
        } else {
            await executeD1Query("DELETE FROM ServiceSpareParts");
        }

        // 9. Sync Settings
        if (settings) {
            await executeD1Query(`
                INSERT OR REPLACE INTO Settings (
                    id, printerTemplate, printerPlaceholders, boxTemplate, boxPlaceholders,
                    selectedPrinter, printerLabelPrinter, boxLabelPrinter, nextSerialStart
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                settings.id, settings.printerTemplate || '', settings.printerPlaceholders || '[]',
                settings.boxTemplate || '', settings.boxPlaceholders || '[]', settings.selectedPrinter || '',
                settings.printerLabelPrinter || '', settings.boxLabelPrinter || '', settings.nextSerialStart || 1
            ]);
        }

        // 10. Sync KV Store
        try {
            await Promise.all([
                putKVValue('service_tickets', serviceTickets || []),
                putKVValue('assemblies', assemblies || []),
                putKVValue('printer_models', models || []),
                putKVValue('part_numbers', parts || []),
                putKVValue('settings', settings || {})
            ]);
        } catch (kvErr) { }
    } catch (err) {
        console.error('[CloudService] Sync Error:', err.message);
    }
}

export function startCloudSyncInterval(db) {
    // Initial pull once on startup to populate empty local DB
    pullCloudToLocal(db).then(() => {
        syncDatabaseToCloud(db);
    }).catch(() => {
        syncDatabaseToCloud(db);
    });

    // Real-time bidirectional synchronization interval (pull & push every 4s)
    setInterval(async () => {
        await pullCloudToLocal(db);
        await syncDatabaseToCloud(db);
    }, 4000);
}
