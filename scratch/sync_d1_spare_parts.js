import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const d1Id = 'cdb63eef-6d7f-476d-8ab9-759ba891eb00';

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

async function syncSparePartsToCloudflareD1() {
    console.log('Syncing Spare Parts to Cloudflare D1 Cloud DB...');
    
    // 1. Delete all old spare parts from D1
    try {
        const delRes = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${d1Id}/query`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ sql: "DELETE FROM ServiceSpareParts;" })
        });
        console.log('Cleared old spare parts from D1:', (await delRes.json()).success ? 'SUCCESS' : 'FAILED');
    } catch (e) {
        console.error('Error deleting old parts from D1:', e.message);
    }

    // 2. Insert new spare parts into D1
    const statements = newSpareParts.map(item => `INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES ('${item.partNo}', '${item.partName.replace(/'/g, "''")}', ${item.stock}, ${item.unitCost});`).join('\n');

    try {
        const insRes = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${d1Id}/query`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ sql: statements })
        });
        const resData = await insRes.json();
        console.log('Inserted new spare parts into D1:', resData.success ? 'SUCCESS' : JSON.stringify(resData));
    } catch (e) {
        console.error('Error inserting parts into D1:', e.message);
    }
}

syncSparePartsToCloudflareD1();
