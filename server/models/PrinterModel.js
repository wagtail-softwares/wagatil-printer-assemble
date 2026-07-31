import mongoose from 'mongoose';

const PrinterModelSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true }
}, { timestamps: true });

export default mongoose.model('PrinterModel', PrinterModelSchema);
