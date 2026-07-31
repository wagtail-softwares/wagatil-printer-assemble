import fs from 'fs';
import path from 'path';

const file = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\WAG PRINTER LABEL.yix';
const content = fs.readFileSync(file, 'utf8');

// Find all xml element tags and content
const regex = /<([^>]+)>/g;
let match;
const tags = new Set();
const colNames = new Set();

while ((match = regex.exec(content)) !== null) {
    const tag = match[1];
    if (tag.includes('Col') || tag.includes('Field') || tag.includes('Name') || tag.includes('Bind') || tag.includes('Value') || tag.includes('Data')) {
        tags.add(tag);
    }
}

console.log('Relevant XML tags in template:');
console.log(Array.from(tags).slice(0, 40));

// Find string contents between tags that look like column names or variable names
const innerRegex = />([^<]+)</g;
while ((match = innerRegex.exec(content)) !== null) {
    const val = match[1].trim();
    if (val && (val.toLowerCase().includes('model') || val.toLowerCase().includes('part') || val.toLowerCase().includes('serial') || val.toLowerCase().includes('mrp') || val.toLowerCase().includes('resolution') || val.includes('{') || val.includes('PN'))) {
        colNames.add(val);
    }
}

console.log('\nColumn/Field values found in template:');
console.log(Array.from(colNames));
