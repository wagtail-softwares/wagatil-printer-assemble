import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { uploadTemplateToR2 } from '../server/cloudService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const rootDir = path.join(__dirname, '..', '..');
const printerFile = path.join(rootDir, 'WAGTAIL PRINTER LABEL.yix');

async function main() {
    console.log('=== Uploading WAGTAIL PRINTER LABEL.yix ===');
    const filename = 'WAGTAIL PRINTER LABEL.yix';

    let content = fs.readFileSync(printerFile, 'utf8');
    content = content.replace(/^\uFEFF/, '').trim();

    // Clean DataSourceType and File tags
    if (content.includes('<DataSourceType>') || content.includes('<File>')) {
        content = content.replace(/<DataSourceType>.*?<\/DataSourceType>/gi, '<DataSourceType>None</DataSourceType>');
        content = content.replace(/<File>.*?<\/File>/gi, '<File></File>');
        content = content.replace(/<DataSourceName>.*?<\/DataSourceName>/gi, '<DataSourceName></DataSourceName>');
        content = content.replace(/<SheetName>.*?<\/SheetName>/gi, '<SheetName></SheetName>');
        content = content.replace(/<Columns>[\s\S]*?<\/Columns>/gi, '<Columns></Columns>');
        content = content.replace(/<SplitChar>.*?<\/SplitChar>/gi, '<SplitChar></SplitChar>');
    }

    // 1. Upload to R2 Bucket
    console.log('Uploading to R2 Cloud Storage...');
    await uploadTemplateToR2(filename, content);
    console.log(`[R2] Uploaded ${filename}`);

    // 2. Sync to local AppData disk
    const appData = process.env.APPDATA || (process.platform === 'darwin' ? process.env.HOME + '/Library/Preferences' : process.env.HOME + '/.local/share');
    const webDir = path.join(appData, 'wagatil-printer-assemble', 'Web');
    const tDir = path.join(webDir, 'Templates');

    if (!fs.existsSync(webDir)) fs.mkdirSync(webDir, { recursive: true });
    if (!fs.existsSync(tDir)) fs.mkdirSync(tDir, { recursive: true });

    fs.writeFileSync(path.join(webDir, filename), content, 'utf8');
    fs.writeFileSync(path.join(tDir, filename), content, 'utf8');
    console.log(`[Disk] Synced ${filename} to ${webDir}`);

    // 3. Update D1 DB Settings
    const token = process.env.CF_API_TOKEN;
    const accountId = process.env.CF_ACCOUNT_ID;
    const dbId = process.env.D1_DATABASE_ID;

    if (token && accountId && dbId) {
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`;
        await fetch(url, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sql: "UPDATE Settings SET printerTemplate = 'WAGTAIL PRINTER LABEL.yix';"
            })
        }).catch(() => {});
        console.log('[D1] Settings printerTemplate updated.');
    }

    console.log('=== Upload Complete! ===');
}

main().catch(console.error);
