import mongoose from 'mongoose';

const SettingsSchema = new mongoose.Schema({
    printerTemplate: { type: String, default: '' },
    printerPlaceholders: { type: [String], default: [] },
    boxTemplate: { type: String, default: '' },
    boxPlaceholders: { type: [String], default: [] },
    selectedPrinter: { type: String, default: '' },
    printerLabelPrinter: { type: String, default: '' },
    boxLabelPrinter: { type: String, default: '' },
    nextSerialStart: { type: Number, default: 1 }
}, { timestamps: true });

export default mongoose.model('Settings', SettingsSchema);
