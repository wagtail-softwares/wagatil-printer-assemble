import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;

console.log('Testing Cloudflare R2 Token Verification...');
console.log('Account ID:', accountId);
console.log('Token Prefix:', token ? token.substring(0, 15) + '...' : 'None');

async function verifyToken() {
    try {
        const response = await fetch(`https://api.cloudflare.com/client/v4/user/tokens/verify`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await response.json();
        console.log('Token Verification Result:', data);
    } catch (err) {
        console.error('Error verifying token:', err);
    }
}

verifyToken();
