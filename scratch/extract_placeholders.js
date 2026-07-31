import fs from 'fs';

function extractAllPlaceholders(filePath) {
    console.log(`\n========================================`);
    console.log(`Analyzing: ${filePath}`);
    console.log(`========================================`);
    const xml = fs.readFileSync(filePath, 'utf8');

    // Extract all tags like <ColumnName>, <FieldName>, <DataField>, <DataSource>, etc.
    const tagMatches = xml.match(/<[^>]+>[^<]+<\/[^>]+>/g) || [];
    for (const item of tagMatches) {
        if (
            item.includes('Field') || 
            item.includes('Column') || 
            item.includes('Name') || 
            item.includes('Data') || 
            item.includes('Bind') ||
            item.includes('Value') ||
            item.includes('Text')
        ) {
            if (!item.includes('PreviewImage') && !item.includes('Font') && item.length < 150) {
                console.log(item);
            }
        }
    }
}

extractAllPlaceholders('f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\WAG PRINTER LABEL.yix');
extractAllPlaceholders('f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\printer label.yix');
extractAllPlaceholders('f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\WAGBOX.yix');
