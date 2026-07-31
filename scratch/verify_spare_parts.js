import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const d1Id = 'cdb63eef-6d7f-476d-8ab9-759ba891eb00';

async function verifyD1Parts() {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${d1Id}/query`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sql: "SELECT * FROM ServiceSpareParts ORDER BY id ASC;" })
    });
    const data = await res.json();
    console.log("Cloud D1 Spare Parts Count:", data.result[0].results.length);
    console.table(data.result[0].results.map(r => ({ PartNo: r.partNo, Name: r.partName, Stock: r.stock, UnitCost: r.unitCost })));
}

verifyD1Parts();
