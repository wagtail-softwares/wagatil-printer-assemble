import sqlite3 from '../server/node_modules/sqlite3/lib/sqlite3.js';
import { open } from '../server/node_modules/sqlite/build/index.js';
import path from 'path';
import fs from 'fs';
import { executeD1Query } from '../server/cloudService.js';

async function testSync() {
    const appdataPath = path.join(process.env.APPDATA, 'wagatil-printer-assemble', 'database.sqlite');
    console.log('Target Local DB:', appdataPath);
    
    if (!fs.existsSync(appdataPath)) {
        console.error('Local DB not found!');
        return;
    }

    const localDb = await open({ filename: appdataPath, driver: sqlite3.Database });

    console.log('\n--- 1. Pulling Cloud D1 Assemblies to Local SQLite ---');
    const cloudRes = await executeD1Query("SELECT * FROM Assemblies");
    const cloudAssemblies = cloudRes?.result?.[0]?.results || [];
    console.log(`Found ${cloudAssemblies.length} assemblies in Cloud D1.`);

    for (const a of cloudAssemblies) {
        await localDb.run(`
            INSERT OR REPLACE INTO Assemblies (
                id, slNo, printerModel, partNo, printerSerial, macId,
                resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            a.id, a.slNo, a.printerModel || '', a.partNo || '', a.printerSerial || '',
            a.macId || '', a.resolution || '203 DPI', a.boardSerial || '', a.bluetoothId || '',
            a.mrp || '', a.assembledBy || '', a.timestamp || new Date().toISOString()
        ]);
    }

    console.log('\n--- 2. Checking Local SQLite Assemblies After Pull ---');
    const updatedLocal = await localDb.all("SELECT id, slNo, printerModel, printerSerial, macId FROM Assemblies ORDER BY slNo DESC LIMIT 10");
    console.log('Updated Local Assemblies (Top 10):', updatedLocal);
}

testSync().catch(console.error);
