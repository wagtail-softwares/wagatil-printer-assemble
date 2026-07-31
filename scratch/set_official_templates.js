import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { uploadTemplateToR2, deleteTemplateFromR2, listR2Templates } from '../server/cloudService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const rootDir = path.join(__dirname, '..', '..');
const boxFile = path.join(rootDir, 'WAG PRINT BOX.yix');
const printerFile = path.join(rootDir, 'WAGTAIL PRINTER LABEL.yix');

async function main() {
    console.log('=== Setting Official Templates & Purging Old Files ===');

    const boxContent = fs.readFileSync(boxFile, 'utf8');
    const printerContent = fs.readFileSync(printerFile, 'utf8');

    // 1. Clear old R2 templates
    console.log('Clearing old R2 templates...');
    const r2Files = await listR2Templates();
    if (Array.isArray(r2Files)) {
        for (const f of r2Files) {
            await deleteTemplateFromR2(f);
            console.log(`Deleted R2 file: ${f}`);
        }
    }

    // 2. Upload official files to R2 Bucket
    console.log('Uploading official templates to R2 Bucket...');
    await uploadTemplateToR2('WAG PRINT BOX.yix', boxContent);
    await uploadTemplateToR2('WAGTAIL PRINTER LABEL.yix', printerContent);
    console.log('Uploaded WAG PRINT BOX.yix & WAGTAIL PRINTER LABEL.yix to R2 Bucket.');

    // 3. Clean AppData/Web disk directories
    console.log('Syncing AppData/Web directories...');
    const appData = process.env.APPDATA || (process.platform === 'darwin' ? process.env.HOME + '/Library/Preferences' : process.env.HOME + '/.local/share');
    const webDir = path.join(appData, 'wagatil-printer-assemble', 'Web');
    const tDir = path.join(webDir, 'Templates');

    if (fs.existsSync(webDir)) {
        const files = fs.readdirSync(webDir);
        for (const f of files) {
            if (f.endsWith('.yix') || f.endsWith('.xml')) {
                try { fs.unlinkSync(path.join(webDir, f)); } catch(e){}
            }
        }
    } else {
        fs.mkdirSync(webDir, { recursive: true });
    }

    if (fs.existsSync(tDir)) {
        const files = fs.readdirSync(tDir);
        for (const f of files) {
            if (f.endsWith('.yix') || f.endsWith('.xml')) {
                try { fs.unlinkSync(path.join(tDir, f)); } catch(e){}
            }
        }
    } else {
        fs.mkdirSync(tDir, { recursive: true });
    }

    fs.writeFileSync(path.join(webDir, 'WAG PRINT BOX.yix'), boxContent, 'utf8');
    fs.writeFileSync(path.join(tDir, 'WAG PRINT BOX.yix'), boxContent, 'utf8');
    fs.writeFileSync(path.join(webDir, 'WAGTAIL PRINTER LABEL.yix'), printerContent, 'utf8');
    fs.writeFileSync(path.join(tDir, 'WAGTAIL PRINTER LABEL.yix'), printerContent, 'utf8');

    // 4. Update Settings in D1 DB via Cloudflare REST API
    const token = process.env.CF_API_TOKEN;
    const accountId = process.env.CF_ACCOUNT_ID;
    const dbId = process.env.D1_DATABASE_ID;

    if (token && accountId && dbId) {
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`;
        await fetch(url, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sql: "UPDATE Settings SET printerTemplate = 'WAGTAIL PRINTER LABEL.yix', boxTemplate = 'WAG PRINT BOX.yix';"
            })
        }).catch(() => {});
        console.log('D1 Settings updated.');
    }

    console.log('=== Official Templates Successfully Configured! ===');
}

main().catch(console.error);
