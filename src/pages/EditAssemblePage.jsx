import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, RefreshCw, CheckCircle, ArrowLeft } from 'lucide-react';
import { useAssemblyData } from '../hooks/useAssemblyData';

const EditAssemblePage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { assemblies, updateAssembly, masterData, loading: dataLoading } = useAssemblyData();
    const [formData, setFormData] = useState({
        printerModel: '',
        partNo: '',
        macId: '',
        printerSerial: '',
        resolution: '203 DPI',
        boardSerial: '',
        bluetoothId: '',
    });
    const [status, setStatus] = useState('idle'); // idle, saving, success

    useEffect(() => {
        if (!dataLoading && assemblies?.length > 0) {
            const record = assemblies.find(a => (a._id || a.id) === id);
            if (record) {
                setFormData({
                    printerModel: record.printerModel || '',
                    partNo: record.partNo || '',
                    macId: record.macId || '',
                    printerSerial: record.printerSerial || '',
                    resolution: record.resolution || '203 DPI',
                    boardSerial: record.boardSerial || '',
                    bluetoothId: record.bluetoothId || '',
                });
            }
        }
    }, [id, assemblies, dataLoading]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setStatus('saving');

        // Simulate network delay
        setTimeout(() => {
            updateAssembly(id, formData);
            setStatus('success');

            setTimeout(() => {
                navigate('/reports');
            }, 1000);
        }, 500);
    };

    if (dataLoading) {
        return <div className="flex items-center justify-center h-64 text-gray-400">Loading record...</div>;
    }

    const record = assemblies.find(a => (a._id || a.id) === id);
    if (!record) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500 mb-4">Record not found.</p>
                <button onClick={() => navigate('/reports')} className="text-violet-600 font-medium">Back to Reports</button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate('/reports')}
                    className="p-2 hover:bg-white rounded-full transition-colors group"
                >
                    <ArrowLeft size={24} className="text-gray-400 group-hover:text-violet-600" />
                </button>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Edit Assembly</h1>
                    <p className="text-gray-500 mt-1 text-sm font-mono">Modifying record #{record.slNo}</p>
                </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 relative overflow-hidden max-w-4xl">
                {/* Background decoration */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-violet-100 to-pink-100 rounded-full blur-3xl opacity-50 -mr-16 -mt-16 pointer-events-none"></div>

                <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Printer Serial No</label>
                            <input
                                type="text"
                                name="printerSerial"
                                value={formData.printerSerial}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Printer Model</label>
                            <select
                                name="printerModel"
                                value={formData.printerModel}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all appearance-none"
                            >
                                <option value="">Select Model...</option>
                                {(masterData?.models || []).map(model => (
                                    <option key={model} value={model}>{model}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Part Number</label>
                            <select
                                name="partNo"
                                value={formData.partNo}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all appearance-none"
                            >
                                <option value="">Select Part No...</option>
                                {(masterData?.partNumbers || []).map(pn => (
                                    <option key={pn} value={pn}>{pn}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Resolution</label>
                            <select
                                name="resolution"
                                value={formData.resolution}
                                onChange={handleInputChange}
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all appearance-none"
                            >
                                {(masterData?.resolutions || []).map(res => (
                                    <option key={res} value={res}>{res}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">MAC ID</label>
                            <input
                                type="text"
                                name="macId"
                                value={formData.macId}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Board Serial No</label>
                            <input
                                type="text"
                                name="boardSerial"
                                value={formData.boardSerial}
                                onChange={handleInputChange}
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Bluetooth Board No</label>
                            <input
                                type="text"
                                name="bluetoothId"
                                value={formData.bluetoothId}
                                onChange={handleInputChange}
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                            />
                        </div>
                    </div>

                    <div className="pt-4 flex items-center gap-4">
                        <button
                            type="submit"
                            disabled={status !== 'idle'}
                            className={`flex-1 md:flex-none px-8 py-3 rounded-xl font-semibold shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-2
                                ${status === 'success'
                                    ? 'bg-green-500 text-white shadow-green-200'
                                    : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white shadow-indigo-200'
                                }
                            `}
                        >
                            {status === 'idle' && <><Save size={20} /> Save Changes</>}
                            {status === 'saving' && <><RefreshCw size={20} className="animate-spin" /> Updating...</>}
                            {status === 'success' && <><CheckCircle size={20} /> Updated!</>}
                        </button>

                        <button
                            type="button"
                            onClick={() => navigate('/reports')}
                            className="px-6 py-3 bg-gray-50 hover:bg-gray-100 text-gray-700 font-medium rounded-xl border border-gray-200 transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditAssemblePage;
