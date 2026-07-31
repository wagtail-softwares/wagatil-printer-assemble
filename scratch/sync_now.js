import { initDb } from '../server/database.js';
import { syncDatabaseToCloud } from '../server/cloudService.js';

async function main() {
    console.log('Connecting to local DB and syncing to Cloudflare D1 "wagtail-service"...');
    const db = await initDb();
    await syncDatabaseToCloud(db);
    console.log('\nInitial Cloud Sync Complete!');
    process.exit(0);
}

main();
