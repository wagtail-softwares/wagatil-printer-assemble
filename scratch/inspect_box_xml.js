import fs from 'fs';
import path from 'path';

const file = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\Wagtail Box label 100mm x 75mm.yix';
if (fs.existsSync(file)) {
    const xml = fs.readFileSync(file, 'utf8');
    console.log('XML snippet containing DataSource or Excel:');
    const matches = xml.match(/<DataSource[\s\S]*?<\/DataSource>|<DataFilePath[\s\S]*?<\/DataFilePath>|<Excel[\s\S]*?<\/Excel>|WAGTAIL PRINTERS MRP LIST/gi) || [];
    console.log(matches);
}
