import fs from 'fs';
import path from 'path';

const webDir = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web';
const file1 = path.join(webDir, 'WAG PRINTER LABEL.yix');
const file2 = path.join(webDir, 'printer label.yix');

function inspectFields(filePath) {
    console.log(`\n=== Inspecting ${path.basename(filePath)} ===`);
    if (!fs.existsSync(filePath)) {
        console.log('File does not exist!');
        return;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Find all field / column / variable names in the XML
    const matches = content.match(/<FieldName>(.*?)<\/FieldName>|<Name>(.*?)<\/Name>|<BindingField>(.*?)<\/BindingField>|<Text>(.*?)<\/Text>/gi) || [];
    console.log('Found tags:');
    const unique = new Set();
    for (const m of matches) {
        unique.add(m);
    }
    console.log(Array.from(unique).slice(0, 50).join('\n'));
}

inspectFields(file1);
inspectFields(file2);
