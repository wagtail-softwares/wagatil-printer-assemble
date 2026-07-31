import fs from 'fs';
import path from 'path';

const dir = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\Templates';
const files = fs.readdirSync(dir);

console.log(`Checking ${files.length} template files in ${dir}:\n`);

for (const file of files) {
    if (file.endsWith('.yix')) {
        const filePath = path.join(dir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const firstLine = content.substring(0, 100).replace(/\r?\n/g, '');
        const isValidXml = content.trim().startsWith('<');
        console.log(`${isValidXml ? '✓ VALID  ' : '✗ INVALID'} : [${file}] - First 50 chars: ${firstLine.substring(0, 50)}`);
    }
}
