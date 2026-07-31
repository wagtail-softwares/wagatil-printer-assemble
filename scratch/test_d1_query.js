import { executeD1Query } from '../server/cloudService.js';

async function test() {
    console.log('Testing Cloudflare D1 Connection...');
    const result = await executeD1Query("SELECT 1 as test");
    console.log('Cloudflare D1 Response:', JSON.stringify(result, null, 2));
}

test();
