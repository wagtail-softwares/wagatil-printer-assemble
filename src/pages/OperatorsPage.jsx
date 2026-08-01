import { useState, useEffect } from 'react';
import { UserPlus, Trash2, Shield, User, KeyRound, RefreshCw, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePopup } from '../context/PopupContext';
import { getApiUrl } from '../config';

const OperatorsPage = () => {
    const { user: currentUser } = useAuth();
    const { showAlert, showConfirm } = usePopup();
    const [operators, setOperators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    const [newOperator, setNewOperator] = useState({
        name: '',
        employeeId: '',
        pin: '',
        role: 'operator'
    });

    const fetchOperators = async () => {
        try {
            const response = await fetch(`${getApiUrl()}/operators`);
            if (response.ok) {
                const data = await response.json();
                setOperators(data);
            }
        } catch (err) {
            console.error('Error fetching operators:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOperators();
    }, []);

    const handleAddOperator = async (e) => {
        e.preventDefault();
        setError('');
        setIsSaving(true);

        try {
            const response = await fetch(`${getApiUrl()}/operators`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newOperator)
            });

            if (response.ok) {
                const updatedList = await response.json();
                setOperators(updatedList);
                setNewOperator({ name: '', employeeId: '', pin: '', role: 'operator' });
            } else {
                const err = await response.json();
                setError(err.message || 'Failed to add operator');
            }
        } catch {
            setError('Server connection error. Is the server running?');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteOperator = async (id, name) => {
        if (name === 'Admin' || name === currentUser.name) {
            showAlert({ title: 'Action Denied', message: 'Cannot delete protected account.', type: 'warning' });
            return;
        }

        const confirmed = await showConfirm({
            title: 'Delete Operator',
            message: `Are you sure you want to delete operator "${name}"?`,
            type: 'delete'
        });

        if (confirmed) {
            try {
                const response = await fetch(`${getApiUrl()}/operators/${id}`, {
                    method: 'DELETE'
                });
                if (response.ok) {
                    const updatedList = await response.json();
                    setOperators(updatedList);
                    showAlert({ title: 'Operator Deleted', message: `Operator "${name}" removed.`, type: 'delete' });
                }
            } catch (err) {
                console.error('Error deleting operator:', err);
                showAlert({ title: 'Delete Error', message: err.message, type: 'error' });
            }
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <RefreshCw className="w-8 h-8 animate-spin mb-4 text-violet-500" />
                <p className="text-lg font-medium">Loading Operators...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Manage Operators</h1>
                    <p className="text-gray-500 mt-1 font-medium">Add or remove system operators and administrators</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Add New Operator Form */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 sticky top-6">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 bg-violet-100 rounded-lg">
                                <UserPlus className="w-5 h-5 text-violet-600" />
                            </div>
                            <h2 className="text-xl font-bold text-gray-900">New Operator</h2>
                        </div>

                        <form onSubmit={handleAddOperator} className="space-y-4">
                            {error && (
                                <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-2 text-red-600 text-sm">
                                    <AlertCircle size={16} />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Full Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newOperator.name}
                                    onChange={(e) => setNewOperator({ ...newOperator, name: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 outline-none transition-all"
                                    placeholder="e.g. John Doe"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Employee ID</label>
                                <input
                                    type="text"
                                    required
                                    value={newOperator.employeeId}
                                    onChange={(e) => setNewOperator({ ...newOperator, employeeId: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 outline-none transition-all"
                                    placeholder="e.g. EMP001"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Access PIN</label>
                                <input
                                    type="password"
                                    required
                                    value={newOperator.pin}
                                    onChange={(e) => setNewOperator({ ...newOperator, pin: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 outline-none transition-all"
                                    placeholder="4-digit PIN"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Role</label>
                                <select
                                    value={newOperator.role}
                                    onChange={(e) => setNewOperator({ ...newOperator, role: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 outline-none transition-all appearance-none"
                                >
                                    <option value="operator">Operator</option>
                                    <option value="admin">Administrator</option>
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={isSaving}
                                className="w-full bg-violet-600 text-white font-bold py-3 rounded-xl shadow-lg shadow-violet-100 hover:bg-violet-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSaving ? <RefreshCw className="animate-spin w-5 h-5" /> : <><UserPlus size={18} /> Add Operator</>}
                            </button>
                        </form>
                    </div>
                </div>

                {/* Operator List */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-4 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">User</th>
                                    <th className="px-4 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">Employee ID</th>
                                    <th className="px-4 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">Role</th>
                                    <th className="px-4 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {Array.isArray(operators) && operators.map((op) => (
                                    <tr key={op._id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-4 py-4">
                                            <div className="flex items-center justify-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                                                    {op.name.charAt(0)}
                                                </div>
                                                <span className="font-semibold text-gray-900 text-sm">{op.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 text-gray-600 font-mono text-xs text-center">{op.employeeId}</td>
                                        <td className="px-4 py-4 text-center">
                                            {op.role === 'admin' ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">
                                                    <Shield size={10} /> Admin
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">
                                                    <User size={10} /> Operator
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-center">
                                            <button
                                                onClick={() => handleDeleteOperator(op._id || op.id, op.name)}
                                                disabled={op.name === 'Admin' || op.name === currentUser?.name}
                                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all disabled:opacity-0"
                                                title="Delete Operator"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OperatorsPage;
