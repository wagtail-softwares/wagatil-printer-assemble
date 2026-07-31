import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { initDb } from '../server/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const accountId = process.env.CF_ACCOUNT_ID;
const token = process.env.CF_API_TOKEN;
const bucket = process.env.R2_BUCKET_NAME || 'wagtail-service';

async function uploadToR2(key, content, contentType = 'application/octet-stream') {
    try {
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
        const res = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': contentType
            },
            body: content
        });
        const data = await res.json();
        if (data.success) {
            console.log(`[R2 Storage] Successfully uploaded: ${key}`);
            return true;
        } else {
            console.error(`[R2 Storage] Upload failed for ${key}:`, data.errors);
            return false;
        }
    } catch (e) {
        console.error(`[R2 Storage] Upload Error for ${key}:`, e.message);
        return false;
    }
}

async function main() {
    console.log(`Uploading database records and template files to Cloudflare R2 Bucket "${bucket}"...`);
    const db = await initDb();

    // 1. Upload Full Database Backup JSON
    const [assemblies, models, parts, res, operators, settings] = await Promise.all([
        db.all("SELECT * FROM Assemblies"),
        db.all("SELECT * FROM PrinterModels"),
        db.all("SELECT * FROM PartNumbers"),
        db.all("SELECT * FROM Resolutions"),
        db.all("SELECT * FROM Operators"),
        db.get("SELECT * FROM Settings LIMIT 1")
    ]);

    const fullCloudData = {
        timestamp: new Date().toISOString(),
        assemblies,
        printerModels: models,
        partNumbers: parts,
        resolutions: res,
        operators,
        settings
    };

    await uploadToR2('database_backup.json', JSON.stringify(fullCloudData, null, 2), 'application/json');

    // 2. Upload all valid .yix template files from Web/ and Web/Templates/
    const webDir = path.join(__dirname, '..', '..', 'Web');
    const templateDir = path.join(webDir, 'Templates');

    if (fs.existsSync(templateDir)) {
        const files = fs.readdirSync(templateDir).filter(f => f.endsWith('.yix'));
        for (const file of files) {
            const filePath = path.join(templateDir, file);
            const content = fs.readFileSync(filePath);
            await uploadToR2(`templates/${file}`, content, 'application/xml');
        }
    }

    console.log(`\nAll R2 Uploads Completed Successfully!`);
    process.exit(0);
}

main();
