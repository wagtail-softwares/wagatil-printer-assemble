import { useEffect, useState } from 'react';
import { UserCheck, PlusCircle, RefreshCw, User, Phone, Shield, Trash2 } from 'lucide-react';
import { getApiUrl } from '../../utils/printService';
import { usePopup } from '../../context/PopupContext';

export default function ServiceEngineersPage() {
    const { showAlert, showConfirm } = usePopup();
    const [engineers, setEngineers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', employeeId: '', mobile: '' });
    const [submitting, setSubmitting] = useState(false);

    const fetchEngineers = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/engineers`);
            if (res.ok) {
                setEngineers(await res.json());
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEngineers();
    }, []);

    const handleAddEngineer = async (e) => {
        e.preventDefault();
        if (!form.name || !form.employeeId) return;
        setSubmitting(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/engineers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            if (res.ok) {
                showAlert({ title: 'Engineer Added', message: 'Engineer added successfully!', type: 'success' });
                setShowModal(false);
                setForm({ name: '', employeeId: '', mobile: '' });
                fetchEngineers();
            } else {
                const err = await res.json();
                showAlert({ title: 'Error', message: err.message, type: 'error' });
            }
        } catch (err) {
            showAlert({ title: 'Error', message: err.message, type: 'error' });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>
            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Service Engineers</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Manage authorized service technicians, assignments, and active tickets</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchEngineers}
                        title="Refresh List"
                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Add New Engineer</span>
                    </button>
                </div>
            </div>

            {/* Engineers Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {engineers.map((eng) => (
                    <div key={eng.id} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3 relative overflow-hidden group">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 text-white font-black flex items-center justify-center text-sm shadow-md">
                                    {eng.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-gray-900">{eng.name}</h3>
                                    <p className="text-[10px] font-mono font-bold text-blue-600">ID: {eng.employeeId}</p>
                                </div>
                            </div>
                            <button
                                onClick={async () => {
                                    const confirmed = await showConfirm({
                                        title: 'Delete Engineer',
                                        message: `Are you sure you want to delete engineer "${eng.name}"?`,
                                        type: 'delete'
                                    });
                                    if (confirmed) {
                                        try {
                                            const res = await fetch(`${getApiUrl()}/service/engineers/${eng.id}`, { method: 'DELETE' });
                                            if (res.ok) {
                                                const updated = await res.json();
                                                setEngineers(updated);
                                                showAlert({ title: 'Engineer Deleted', message: `Engineer "${eng.name}" removed.`, type: 'delete' });
                                            }
                                        } catch (err) {
                                            console.error('Error deleting engineer:', err);
                                            showAlert({ title: 'Delete Error', message: err.message, type: 'error' });
                                        }
                                    }
                                }}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                title="Delete Engineer"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="text-xs text-gray-500 flex items-center gap-1.5 pt-2 border-t border-gray-50">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            <span>{eng.mobile || 'No contact provided'}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Add Engineer Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <h3 className="font-bold text-base text-gray-900">Add Service Engineer</h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-700 font-bold text-sm">✕</button>
                        </div>

                        <form onSubmit={handleAddEngineer} className="space-y-4 text-xs">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Engineer Full Name *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Enter Engineer Name"
                                    value={form.name}
                                    onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Employee ID *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. ENG-01"
                                    value={form.employeeId}
                                    onChange={(e) => setForm(prev => ({ ...prev, employeeId: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-mono font-bold outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Mobile Number</label>
                                <input
                                    type="tel"
                                    placeholder="Enter 10-digit mobile"
                                    value={form.mobile}
                                    onChange={(e) => setForm(prev => ({ ...prev, mobile: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-mono font-medium outline-none"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 bg-gray-100 text-gray-700 font-bold rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-md"
                                >
                                    {submitting ? 'Saving...' : 'Save Engineer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
