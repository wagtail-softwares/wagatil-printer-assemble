import mongoose from 'mongoose';

const PartNumberSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true }
}, { timestamps: true });

export default mongoose.model('PartNumber', PartNumberSchema);
