import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;

console.log('Testing Cloudflare R2 REST API...');
console.log('Account ID:', accountId);

async function listBuckets() {
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        const data = await res.json();
        console.log('List Buckets Result:');
        console.log(JSON.stringify(data, null, 2));
    } catch (e) {
        console.error('Error listing buckets:', e.message);
    }
}

listBuckets();
