import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const kvName = 'wagtail-service';

console.log(`Creating Cloudflare KV Namespace: "${kvName}"...`);
console.log('Account ID:', accountId);

async function createKVNamespace() {
    try {
        const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ title: kvName })
        });
        const data = await res.json();
        console.log('KV Namespace Creation Result:');
        console.log(JSON.stringify(data, null, 2));
        return data;
    } catch (e) {
        console.error('Error creating KV Namespace:', e.message);
    }
}

createKVNamespace();
