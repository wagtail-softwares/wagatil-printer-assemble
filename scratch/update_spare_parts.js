import sqlite3 from '../server/node_modules/sqlite3/lib/sqlite3.js';
import { open } from '../server/node_modules/sqlite/build/index.js';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';

const execAsync = util.promisify(exec);
const dbPath = path.resolve('server/database.sqlite');

const newSpareParts = [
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

async function updateSpareParts() {
    console.log("Connecting to local SQLite database...");
    const db = await open({ filename: dbPath, driver: sqlite3.Database });

    await db.exec(`
        CREATE TABLE IF NOT EXISTS ServiceSpareParts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            partNo TEXT UNIQUE NOT NULL,
            partName TEXT NOT NULL,
            stock INTEGER DEFAULT 0,
            unitCost REAL DEFAULT 0,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // 1. Delete all old data
    await db.run("DELETE FROM ServiceSpareParts");
    console.log("Deleted old spare parts data from local SQLite database.");

    // 2. Insert new spare parts data
    for (const item of newSpareParts) {
        await db.run(
            "INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?)",
            [item.partNo, item.partName, item.stock, item.unitCost]
        );
    }
    console.log(`Successfully inserted ${newSpareParts.length} new spare parts into local SQLite database!`);

    await db.close();

    // 3. Sync to Cloudflare D1 Cloud DB
    console.log("\nSyncing new spare parts inventory to Cloudflare D1 Database...");
    try {
        await execAsync(`npx wrangler d1 execute wagtail-service --remote --command "DELETE FROM ServiceSpareParts;"`);
        console.log("Cleared old spare parts from Cloudflare D1.");

        for (const item of newSpareParts) {
            const sql = `INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES ('${item.partNo}', '${item.partName.replace(/'/g, "''")}', ${item.stock}, ${item.unitCost});`;
            await execAsync(`npx wrangler d1 execute wagtail-service --remote --command "${sql}"`);
        }
        console.log(`Successfully synced all ${newSpareParts.length} spare parts to Cloudflare D1 Database!`);
    } catch (err) {
        console.error("Cloudflare D1 sync error:", err.message);
    }
}

updateSpareParts().catch(console.error);
