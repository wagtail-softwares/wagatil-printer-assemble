const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: 'e:/WAGATIL WEBS/Wagatil printer assemble/Wagatil printer assemble/server/.env' });

const SettingsSchema = new mongoose.Schema({
    printerTemplate: String,
    boxTemplate: String,
    selectedPrinter: String,
    leftMargin: Number,
    topMargin: Number,
}, { collection: 'settings' });

const Settings = mongoose.model('Settings', SettingsSchema);

async function checkSettings() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        const settings = await Settings.findOne();
        console.log('Current Settings:', JSON.stringify(settings, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkSettings();
