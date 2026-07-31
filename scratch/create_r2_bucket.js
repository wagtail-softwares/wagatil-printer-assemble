import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const bucketName = 'wagtail-service';

console.log(`Attempting to create Cloudflare R2 Bucket: "${bucketName}"...`);
console.log('Account ID:', accountId);

async function createR2Bucket() {
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: bucketName })
        });
        const data = await res.json();
        console.log('R2 Bucket Creation Result:');
        console.log(JSON.stringify(data, null, 2));
        return data;
    } catch (e) {
        console.error('Error creating R2 Bucket:', e.message);
    }
}

createR2Bucket();
