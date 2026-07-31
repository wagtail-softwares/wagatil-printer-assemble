import { initDb } from '../server/database.js';

async function test() {
    console.log('Testing initDb()...');
    const db = await initDb();
    console.log('Testing db.all("SELECT * FROM PrinterModels")...');
    const models = await db.all("SELECT * FROM PrinterModels");
    console.log('Models in Cloud DB:', models);
    console.log('Testing db.all("SELECT * FROM Assemblies")...');
    const assemblies = await db.all("SELECT * FROM Assemblies");
    console.log('Assemblies count in Cloud DB:', assemblies.length);
}

test();
