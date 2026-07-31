import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchTemplateFromR2 } from '../server/cloudService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

async function main() {
    console.log('Fetching WAGTAIL PRINTER LABEL.yix from R2 Bucket...');
    const content = await fetchTemplateFromR2('WAGTAIL PRINTER LABEL.yix');
    if (!content) {
        console.log('Content is NULL!');
        return;
    }
    console.log('R2 Content Length:', content.length);
    const matches = content.matchAll(/<TextValue><!\[CDATA\[([\s\S]*?)\]\]><\/TextValue>/gi);
    for (const m of matches) {
        console.log('TextValue:', m[1]);
    }
}

main().catch(console.error);
