import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';

async function deleteR2Object(key) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
    const res = await fetch(url, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
    const data = await res.json();
    console.log(`Delete ${key}:`, data);
}

async function main() {
    console.log('Deleting template objects from R2 Bucket...');
    await deleteR2Object('templates/WAG PRINT BOX.yix');
    await deleteR2Object('templates/WAGTAIL PRINTER BOX LABEL.yix');
}

main().catch(console.error);
