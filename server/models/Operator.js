import mongoose from 'mongoose';

const OperatorSchema = new mongoose.Schema({
    name: { type: String, required: true },
    employeeId: { type: String, required: true, unique: true },
    pin: { type: String, required: true },
    role: { type: String, default: 'operator' },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Operator', OperatorSchema);
