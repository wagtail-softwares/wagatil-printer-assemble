import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const d1Id = 'cdb63eef-6d7f-476d-8ab9-759ba891eb00';

async function updateAdmin() {
    console.log('Updating Admin operator PIN in D1 database...');
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${d1Id}/query`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                sql: "INSERT OR REPLACE INTO Operators (id, name, employeeId, pin, role, isActive) VALUES (1, 'Admin Operator', 'admin', '12345', 'admin', 1)"
            })
        });
        const data = await res.json();
        console.log('Update Result:', JSON.stringify(data, null, 2));
    } catch (e) {
        console.error('Error updating admin:', e.message);
    }
}

updateAdmin();
