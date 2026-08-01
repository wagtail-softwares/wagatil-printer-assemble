import { useEffect, useState } from 'react';
import { HardDrive, PlusCircle, RefreshCw, Package, Tag, Trash2 } from 'lucide-react';
import { getApiUrl } from '../../utils/printService';
import { usePopup } from '../../context/PopupContext';

export default function ServiceSparePartsPage() {
    const { showAlert, showConfirm } = usePopup();
    const [spareParts, setSpareParts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ partNo: '', partName: '', stock: 10 });
    const [submitting, setSubmitting] = useState(false);

    const fetchParts = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/spare-parts`);
            if (res.ok) {
                setSpareParts(await res.json());
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchParts();
    }, []);

    const handleAddPart = async (e) => {
        e.preventDefault();
        if (!form.partNo || !form.partName) return;
        setSubmitting(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/spare-parts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            if (res.ok) {
                showAlert({ title: 'Spare Part Added', message: 'Spare part added to inventory!', type: 'success' });
                setShowModal(false);
                setForm({ partNo: '', partName: '', stock: 10 });
                fetchParts();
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
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Spare Parts Inventory</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Manage replacement components, inventory stock, and spare parts catalog</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchParts}
                        title="Refresh Inventory"
                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Add Spare Part</span>
                    </button>
                </div>
            </div>

            {/* Spare Parts Inventory Table */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400">
                                <th className="py-3 px-4">Part Number</th>
                                <th className="py-3 px-4">Part Name</th>
                                <th className="py-3 px-4 text-center">Available Stock</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="text-center py-8 text-gray-400">Loading inventory...</td>
                                </tr>
                            ) : spareParts.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="text-center py-8 text-gray-400">No spare parts in inventory.</td>
                                </tr>
                            ) : (
                                spareParts.map((p) => (
                                    <tr key={p.id} className="hover:bg-purple-50/50 transition-colors">
                                        <td className="py-3 px-4 font-mono font-bold text-blue-700">{p.partNo}</td>
                                        <td className="py-3 px-4 font-bold text-gray-800">{p.partName}</td>
                                        <td className="py-3 px-4 text-center">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                                p.stock > 5 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                                            }`}>
                                                {p.stock} Units
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                             <button
                                                onClick={async () => {
                                                    const confirmed = await showConfirm({
                                                        title: 'Delete Spare Part',
                                                        message: `Are you sure you want to delete spare part "${p.partName || p.partNo}"?`,
                                                        type: 'delete'
                                                    });
                                                    if (confirmed) {
                                                        try {
                                                            const res = await fetch(`${getApiUrl()}/service/spare-parts/${p.id}`, { method: 'DELETE' });
                                                            if (res.ok) {
                                                                const updated = await res.json();
                                                                setSpareParts(updated);
                                                                showAlert({ title: 'Part Deleted', message: `Spare part "${p.partName || p.partNo}" removed.`, type: 'delete' });
                                                            }
                                                        } catch (err) {
                                                            console.error('Error deleting spare part:', err);
                                                            showAlert({ title: 'Delete Error', message: err.message, type: 'error' });
                                                        }
                                                    }
                                                }}
                                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                                title="Delete Spare Part"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Part Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up border border-gray-100">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <h3 className="font-bold text-base text-gray-900">Add Spare Part</h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-700 font-bold text-sm">✕</button>
                        </div>

                        <form onSubmit={handleAddPart} className="space-y-4 text-xs">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Part Number *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. SP-HEAD-300"
                                    value={form.partNo}
                                    onChange={(e) => setForm(prev => ({ ...prev, partNo: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-mono font-bold outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Part Name / Description *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. 300 DPI Thermal Print Head"
                                    value={form.partName}
                                    onChange={(e) => setForm(prev => ({ ...prev, partName: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Initial Stock Quantity *</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={form.stock}
                                    onChange={(e) => setForm(prev => ({ ...prev, stock: e.target.value }))}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-center outline-none"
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
                                    {submitting ? 'Saving...' : 'Save Spare Part'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
