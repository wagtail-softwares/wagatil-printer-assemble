import mongoose from 'mongoose';

const AssemblySchema = new mongoose.Schema({
    slNo: { type: Number, required: true },
    printerModel: String,
    partNo: String,
    printerSerial: String,
    macId: String,
    resolution: String,
    boardSerial: String,
    bluetoothId: String,
    mrp: String,
    assembledBy: String,
    timestamp: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model('Assembly', AssemblySchema);
