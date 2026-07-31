import { executeD1Query } from '../server/cloudService.js';

async function inspectAllCloudD1() {
    console.log('=== INSPECTING CLOUDFLARE D1 TABLES ===');
    
    const tables = ['Assemblies', 'ServiceTickets', 'PrinterModels', 'PartNumbers', 'Resolutions', 'Operators', 'Engineers', 'ServiceSpareParts'];
    
    for (const table of tables) {
        try {
            const res = await executeD1Query(`SELECT * FROM ${table}`);
            const rows = res?.result?.[0]?.results || [];
            console.log(`\nTable [${table}] -> Count: ${rows.length}`);
            if (rows.length > 0) {
                console.log('Sample rows:', rows.slice(0, 3));
            }
        } catch (e) {
            console.error(`Error querying ${table}:`, e.message);
        }
    }
}

inspectAllCloudD1().catch(console.error);
