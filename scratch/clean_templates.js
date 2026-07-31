import fs from 'fs';
import path from 'path';

const webDir = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web';
const templateDir = path.join(webDir, 'Templates');

if (fs.existsSync(templateDir)) {
    const files = fs.readdirSync(templateDir);
    let cleaned = 0;
    let synced = 0;

    for (const file of files) {
        if (file.endsWith('.yix')) {
            const templatePath = path.join(templateDir, file);
            const content = fs.readFileSync(templatePath, 'utf8');

            // Check if file is corrupted (HTML fallback)
            if (content.trim().startsWith('<!DOCTYPE html>') || content.trim().startsWith('<html')) {
                fs.unlinkSync(templatePath);
                console.log(`Deleted corrupted template: ${file}`);
                cleaned++;
            } else {
                // Copy valid template to Web root directory as well
                const rootPath = path.join(webDir, file);
                fs.copyFileSync(templatePath, rootPath);
                synced++;
            }
        }
    }
    console.log(`Cleaned ${cleaned} corrupted files. Synced ${synced} valid template files to Web root.`);
}
