const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../server/database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err);
        return;
    }
    console.log('Connected to SQLite database.');
});

db.all("SELECT name FROM sqlite_master WHERE type='table'", [], (err, rows) => {
    if (err) throw err;
    console.log('Tables:', rows);
});

db.all("SELECT * FROM Settings", [], (err, rows) => {
    if (err) throw err;
    console.log('Settings:', rows);
});
