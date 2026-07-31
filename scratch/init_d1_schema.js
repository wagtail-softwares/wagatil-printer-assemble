import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const d1Id = 'cdb63eef-6d7f-476d-8ab9-759ba891eb00';

console.log('Initializing Cloudflare D1 Database Schema for "wagtail-service"...');

async function executeD1Query(sql, params = []) {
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
        return data;
    } catch (e) {
        console.error('Error executing D1 Query:', e.message);
    }
}

async function main() {
    const schemaSql = `
        CREATE TABLE IF NOT EXISTS PrinterModels (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS PartNumbers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS Resolutions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS Operators (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            employeeId TEXT UNIQUE NOT NULL,
            pin TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'operator',
            isActive INTEGER NOT NULL DEFAULT 1,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS Assemblies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slNo INTEGER NOT NULL,
            printerModel TEXT,
            partNo TEXT,
            printerSerial TEXT,
            macId TEXT,
            resolution TEXT,
            boardSerial TEXT,
            bluetoothId TEXT,
            mrp TEXT,
            assembledBy TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS Settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            printerTemplate TEXT DEFAULT 'WAG PRINTER LABEL.yix',
            printerPlaceholders TEXT DEFAULT '[]',
            boxTemplate TEXT DEFAULT 'WAGBOX.yix',
            boxPlaceholders TEXT DEFAULT '[]',
            selectedPrinter TEXT DEFAULT '',
            printerLabelPrinter TEXT DEFAULT '',
            boxLabelPrinter TEXT DEFAULT '',
            nextSerialStart INTEGER DEFAULT 1
        );
    `;

    console.log('Creating D1 tables...');
    const result = await executeD1Query(schemaSql);
    console.log('Schema Creation Result:', JSON.stringify(result, null, 2));
}

main();
