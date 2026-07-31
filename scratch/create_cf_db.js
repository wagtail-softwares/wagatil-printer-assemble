import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const dbName = 'wagtail-service';

console.log(`Attempting to create Cloudflare D1 Database and R2 Bucket: "${dbName}"...`);
console.log('Account ID:', accountId);

async function createD1Database() {
    console.log('\n--- 1. Creating Cloudflare D1 Database ---');
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: dbName })
        });
        const data = await res.json();
        console.log('D1 Database Creation Result:');
        console.log(JSON.stringify(data, null, 2));
        return data;
    } catch (e) {
        console.error('Error creating D1 Database:', e.message);
    }
}

async function createR2Bucket() {
    console.log('\n--- 2. Creating Cloudflare R2 Bucket ---');
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: dbName })
        });
        const data = await res.json();
        console.log('R2 Bucket Creation Result:');
        console.log(JSON.stringify(data, null, 2));
        return data;
    } catch (e) {
        console.error('Error creating R2 Bucket:', e.message);
    }
}

async function main() {
    await createD1Database();
    await createR2Bucket();
}

main();
