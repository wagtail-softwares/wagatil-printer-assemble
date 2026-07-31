import { initDb } from '../server/database.js';

async function main() {
    console.log('Updating SQLite database Settings active templates...');
    const db = await initDb();
    await db.run("UPDATE Settings SET printerTemplate = 'WAG PRINTER LABEL.yix', boxTemplate = 'WAGBOX.yix' WHERE id = 1");
    console.log('Active templates updated successfully to WAG PRINTER LABEL.yix and WAGBOX.yix!');
    process.exit(0);
}

main();
