import sqlite3 from '../server/node_modules/sqlite3/lib/sqlite3.js';
import { open } from '../server/node_modules/sqlite/build/index.js';
import path from 'path';
import fs from 'fs';
import { executeD1Query } from '../server/cloudService.js';

async function check() {
    console.log('=== CHECKING LOCAL SQLITE DATABASES ===');
    
    // Check 1: AppData Local DB
    const appdataPath = path.join(process.env.APPDATA, 'wagatil-printer-assemble', 'database.sqlite');
    console.log('1. AppData DB Path:', appdataPath);
    if (fs.existsSync(appdataPath)) {
        const db = await open({ filename: appdataPath, driver: sqlite3.Database });
        const localAssemblies = await db.all("SELECT id, slNo, printerModel, printerSerial, macId FROM Assemblies ORDER BY slNo DESC LIMIT 10");
        console.log('AppData Assemblies (Top 10):', localAssemblies);
    } else {
        console.log('AppData DB file not found.');
    }

    // Check 2: Project Root / Server Local DB
    const projectDbPath = path.join(process.cwd(), 'database.sqlite');
    console.log('\n2. Project Root DB Path:', projectDbPath);
    if (fs.existsSync(projectDbPath)) {
        const db = await open({ filename: projectDbPath, driver: sqlite3.Database });
        const projectAssemblies = await db.all("SELECT id, slNo, printerModel, printerSerial, macId FROM Assemblies ORDER BY slNo DESC LIMIT 10");
        console.log('Project Assemblies (Top 10):', projectAssemblies);
    } else {
        console.log('Project DB file not found.');
    }

    // Check 3: Server subfolder DB
    const serverDbPath = path.join(process.cwd(), 'server', 'database.sqlite');
    console.log('\n3. Server Folder DB Path:', serverDbPath);
    if (fs.existsSync(serverDbPath)) {
        const db = await open({ filename: serverDbPath, driver: sqlite3.Database });
        const serverAssemblies = await db.all("SELECT id, slNo, printerModel, printerSerial, macId FROM Assemblies ORDER BY slNo DESC LIMIT 10");
        console.log('Server Folder Assemblies (Top 10):', serverAssemblies);
    } else {
        console.log('Server Folder DB file not found.');
    }

    console.log('\n=== CHECKING CLOUDFLARE D1 DATABASE ===');
    const res = await executeD1Query("SELECT id, slNo, printerModel, printerSerial, macId FROM Assemblies ORDER BY slNo DESC LIMIT 10");
    if (res && res.result && res.result[0] && res.result[0].results) {
        console.log('Cloud D1 Assemblies (Top 10):', res.result[0].results);
    } else {
        console.log('Failed to fetch from D1:', res);
    }
}

check().catch(console.error);
