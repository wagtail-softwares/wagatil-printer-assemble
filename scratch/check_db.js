import { open } from 'sqlite';
import sqlite3 from 'sqlite3';

async function main() {
    const db = await open({ filename: './server/database.sqlite', driver: sqlite3.Database });
    const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table'");
    console.log('Tables:', tables);
    const settings = await db.get("SELECT * FROM Settings");
    console.log('Settings:', settings);
}

main().catch(console.error);
