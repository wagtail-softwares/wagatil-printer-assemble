
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../server/.env') });

const SettingsSchema = new mongoose.Schema({
    printerTemplate: String,
    boxTemplate: String,
    templateDir: String,
    selectedPrinter: String,
    printerPlaceholders: [String],
    boxPlaceholders: [String]
});

const Settings = mongoose.model('Settings', SettingsSchema);

async function check() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        const settings = await Settings.findOne();
        console.log(JSON.stringify(settings, null, 2));
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

check();
