import fs from 'fs';
import path from 'path';

const file1 = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\Wagtail Box label 100mm x 75mm.yix';
const file2 = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\Templates\\Wagtail Box label 100mm x 75mm.yix';

function fixTemplate(filePath) {
    if (!fs.existsSync(filePath)) return;
    let xml = fs.readFileSync(filePath, 'utf8');

    console.log(`Checking ${path.basename(filePath)}...`);
    if (xml.includes('WAGTAIL PRINTERS MRP LIST.xlsx') || xml.toLowerCase().includes('.xlsx') || xml.toLowerCase().includes('.xls')) {
        console.log('Found hardcoded Excel path in template XML!');

        // Replace any hardcoded excel path tags with empty strings or clean tags
        xml = xml.replace(/<DataFilePath>.*?<\/DataFilePath>/gi, '<DataFilePath></DataFilePath>');
        xml = xml.replace(/<FilePath>.*?<\/FilePath>/gi, '<FilePath></FilePath>');
        xml = xml.replace(/<ConnectionPath>.*?<\/ConnectionPath>/gi, '<ConnectionPath></ConnectionPath>');
        xml = xml.replace(/<ConnectionString>.*?<\/ConnectionString>/gi, '<ConnectionString></ConnectionString>');
        xml = xml.replace(/C:\\Users\\apraj\\OneDrive\\Documents\\WAGTAIL PRINTERS MRP LIST.xlsx/gi, '');

        fs.writeFileSync(filePath, xml, 'utf8');
        console.log('Cleaned template XML successfully!');
    } else {
        console.log('No hardcoded Excel path found in this file.');
    }
}

fixTemplate(file1);
fixTemplate(file2);
