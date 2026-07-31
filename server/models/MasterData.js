import mongoose from 'mongoose';

const masterDataSchema = new mongoose.Schema({
    models: [{ type: String }],
    partNumbers: [{ type: String }],
    resolutions: [{ type: String }],
    printerTemplate: { type: String, default: '' },
    boxTemplate: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('MasterData', masterDataSchema);
