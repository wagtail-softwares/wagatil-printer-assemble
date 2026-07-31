import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MRP_MAPPING = {
    'CT200U': 'Rs. 19,800.00',
    'CT200USL': 'Rs. 26,500.00',
    'CT200UBT': 'Rs. 22,600.00',
    'CT200USLBT': 'Rs. 29,800.00',
    'CT310USL': 'Rs. 29,600.00',
    'CT310USLBT': 'Rs. 31,500.00'
};

const assemblySchema = new mongoose.Schema({
    partNo: String,
    mrp: String
}, { strict: false });

const Assembly = mongoose.model('Assembly', assemblySchema);

async function backfill() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { family: 4 });
        console.log('Connected to DB');

        const assemblies = await Assembly.find({ mrp: { $exists: false } });
        console.log(`Found ${assemblies.length} assemblies without MRP.`);

        for (const item of assemblies) {
            if (item.partNo && MRP_MAPPING[item.partNo]) {
                item.mrp = MRP_MAPPING[item.partNo];
                await item.save();
                console.log(`Updated SL ${item.slNo} (${item.partNo}) -> ${item.mrp}`);
            }
        }
        
        // Also update ones where mrp is empty string or has ₹ symbol just in case
        const withRupee = await Assembly.find({ mrp: { $regex: '₹' } });
        for (const item of withRupee) {
            item.mrp = item.mrp.replace('₹', 'Rs. ');
            await item.save();
            console.log(`Updated SL ${item.slNo} (${item.partNo}) Rupee symbol to Rs.`);
        }

        console.log('Backfill complete!');
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

backfill();
