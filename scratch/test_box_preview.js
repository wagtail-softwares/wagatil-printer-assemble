
import { getPreviewImage } from '../src/utils/printService.js';

// Mock data
const data = {
    printerModel: 'CT310',
    partNo: 'CT310USLBT',
    printerSerial: 'WT2508100076',
    mrp: '31,500',
    macId: 'AABBCCDDEEFF'
};

async function test() {
    try {
        console.log('Testing Box Preview with wagbox.yix...');
        const img = await getPreviewImage('wagbox.yix', data);
        console.log('Preview generated successfully!');
    } catch (err) {
        console.error('Preview failed:', err);
    }
}

test();
