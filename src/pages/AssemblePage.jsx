import { useState, useRef, useEffect, useMemo } from 'react';
import { Scan, Save, RefreshCw, CheckCircle } from 'lucide-react';
import { useAssemblyData } from '../hooks/useAssemblyData';
import { useScanner } from '../hooks/useScanner';
import { useAuth } from '../context/AuthContext';
import { usePopup } from '../context/PopupContext';
import { printLabel } from '../utils/printService';
import TemplatePreviewModal from '../components/TemplatePreviewModal';

const MRP_MAPPING = {
    'CT200U': '19,800',
    'CT200USL': '26,500',
    'CT200UBT': '22,600',
    'CT200USLBT': '29,800',
    'CT310USL': '29,600',
    'CT310USLBT': '31,500'
};

const AssemblePage = () => {
    const { showAlert } = usePopup();
    const {
        addAssembly,
        nextSlNo,
        getAssembliesToday,
        printerModels,
        partNumbers,
        resolutions,
        settings,
        loading
    } = useAssemblyData();
    const { user } = useAuth();
    const [formData, setFormData] = useState({
        printerModel: '',
        partNo: '',
        printerSerial: '',
        resolution: '203 DPI',
        boardSerial: '',
        bluetoothId: '',
        mrp: '',
    });
    const [status, setStatus] = useState('idle'); // idle, saving, success
    const [printPreview, setPrintPreview] = useState({ isOpen: false, data: null, type: 'printer' }); // type: printer or box
    const [autoSerial, setAutoSerial] = useState(false);
    const serialInputRef = useRef(null);

    // Calculate Custom Serial: WT + YY + 0810 + SlNo
    const generatedSerial = useMemo(() => {
        const year = new Date().getFullYear().toString().slice(-2);
        return `WT${year}0810${String(nextSlNo).padStart(4, '0')}`;
    }, [nextSlNo]);

    // Update form when autoSerial is toggled or nextSlNo changes
    useEffect(() => {
        if (autoSerial) {
            setFormData(prev => ({ ...prev, printerSerial: generatedSerial }));
        }
    }, [autoSerial, generatedSerial]);

    // Auto-focus the serial input on load and after reset
    useEffect(() => {
        if (status === 'idle' && serialInputRef.current && !autoSerial) {
            serialInputRef.current.focus();
        }
    }, [status, autoSerial]);

    // Handle scanned input
    useScanner((scannedValue) => {
        if (loading) return;

        if (scannedValue.startsWith('PN-')) {
            const rawPn = scannedValue.replace('PN-', '').trim();
            setFormData(prev => {
                const newData = { ...prev, partNo: rawPn };
                const lookupKey = rawPn ? rawPn.replace(/\s+/g, '') : '';
                if (MRP_MAPPING[lookupKey]) {
                    newData.mrp = MRP_MAPPING[lookupKey];
                } else {
                    newData.mrp = '';
                }
                return newData;
            });
        } else {
            if (!formData.printerSerial) {
                setFormData(prev => ({ ...prev, printerSerial: scannedValue }));
            } else if (!formData.boardSerial) {
                setFormData(prev => ({ ...prev, boardSerial: scannedValue }));
            } else if (!formData.bluetoothId) {
                setFormData(prev => ({ ...prev, bluetoothId: scannedValue }));
            }
        }
    });

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <RefreshCw className="w-8 h-8 animate-spin mb-4 text-violet-500" />
                <p className="text-lg font-medium">Loading Assembly Data...</p>
            </div>
        );
    }

    const todayCount = getAssembliesToday().length;

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            const newData = { ...prev, [name]: value };
            if (name === 'partNo') {
                const lookupKey = value ? value.replace(/\s+/g, '') : '';
                if (lookupKey && MRP_MAPPING[lookupKey]) {
                    newData.mrp = MRP_MAPPING[lookupKey];
                } else {
                    newData.mrp = '';
                }
            }
            return newData;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus('saving');

        const assemblyRecord = {
            ...formData,
            slNo: nextSlNo,
            date: new Date().toISOString(),
            assembledBy: user?.name || 'Unknown'
        };

        await addAssembly(assemblyRecord);
        setStatus('success');

        // Trigger Auto Print Flow - Start with Printer Label
        setPrintPreview({ isOpen: true, data: assemblyRecord, type: 'printer' });

        setFormData({
            printerModel: '',
            partNo: '',
            printerSerial: '',
            resolution: '203 DPI',
            boardSerial: '',
            bluetoothId: '',
        });
        setTimeout(() => setStatus('idle'), 800);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Assemble Unit</h1>
                    <p className="text-gray-500 mt-1 font-medium">Scan components and register new assembly</p>
                </div>
                <div className="px-6 py-3 bg-white rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    <span className="text-sm font-bold text-gray-600 uppercase tracking-wide">
                        {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-violet-100 to-pink-100 rounded-full blur-3xl opacity-50 -mr-16 -mt-16 pointer-events-none"></div>

                        <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium text-gray-700">Printer Serial No</label>
                                        <button 
                                            type="button"
                                            onClick={() => setAutoSerial(!autoSerial)}
                                            className={`text-[10px] uppercase font-bold px-2 py-1 rounded transition-colors shadow-sm border ${
                                                autoSerial ? 'bg-violet-600 text-white border-violet-700' : 'bg-gray-100 text-gray-500 border-gray-200'
                                            }`}
                                        >
                                            {autoSerial ? 'Auto: ON' : 'Auto: OFF'}
                                        </button>
                                    </div>
                                    <input
                                        ref={serialInputRef}
                                        type="text"
                                        name="printerSerial"
                                        value={formData.printerSerial}
                                        onChange={handleInputChange}
                                        placeholder={autoSerial ? generatedSerial : "Scan Chassis SN..."}
                                        required
                                        className={`w-full px-4 py-3 border rounded-xl outline-none transition-all ${
                                            autoSerial ? 'bg-violet-50 border-violet-200 text-violet-700 font-mono font-bold focus:ring-2 focus:ring-violet-500' : 'bg-white border-gray-200 focus:ring-2 focus:ring-violet-500'
                                        }`}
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
                                        {(printerModels || []).map(model => (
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
                                        {(partNumbers || []).map(pn => (
                                            <option key={pn} value={pn}>{pn}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">MRP (Auto)</label>
                                    <input
                                        type="text"
                                        name="mrp"
                                        value={formData.mrp}
                                        readOnly
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed font-mono"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">Resolution</label>
                                    <select
                                        name="resolution"
                                        value={formData.resolution}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all appearance-none"
                                    >
                                        {(resolutions || []).map(res => (
                                            <option key={res} value={res}>{res}</option>
                                        ))}
                                    </select>
                                </div>


                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">Board Serial No</label>
                                    <input
                                        type="text"
                                        name="boardSerial"
                                        value={formData.boardSerial}
                                        onChange={handleInputChange}
                                        placeholder="Scan Board Serial..."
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
                                        placeholder="Scan Bluetooth ID..."
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                            </div>

                            <div className="pt-6 border-t border-gray-50 flex flex-col sm:flex-row items-center gap-4">
                                <button
                                    type="submit"
                                    disabled={status !== 'idle'}
                                    className={`w-full sm:flex-1 px-8 py-4 rounded-2xl font-bold shadow-xl transition-all transform active:scale-95 flex items-center justify-center gap-3 text-lg
                    ${status === 'success'
                                            ? 'bg-emerald-500 text-white shadow-emerald-200'
                                            : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white shadow-indigo-200'
                                        }
                   `}
                                >
                                    {status === 'idle' && <><Save size={24} /> Register Assembly</>}
                                    {status === 'saving' && <><RefreshCw size={24} className="animate-spin" /> Saving...</>}
                                    {status === 'success' && <><CheckCircle size={24} /> Saved!</>}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setFormData({
                                        printerModel: '',
                                        partNo: '',
                                        printerSerial: '',
                                        resolution: '203 DPI',
                                        boardSerial: '',
                                        bluetoothId: ''
                                    })}
                                    className="w-full sm:w-auto px-8 py-4 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold rounded-2xl border border-gray-200 transition-colors"
                                >
                                    Reset Form
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-gradient-to-br from-violet-600 to-indigo-700 rounded-2xl p-6 text-white shadow-xl shadow-indigo-200 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                        <h3 className="text-violet-100 font-medium mb-1">Total Today</h3>
                        <p className="text-4xl font-bold mb-4">{todayCount}</p>
                        <div className="text-sm text-violet-200 bg-white/10 inline-block px-3 py-1 rounded-full">
                            Assembled by You
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-gray-900 font-bold mb-4">Instructions</h3>
                        <ul className="space-y-2 text-sm text-gray-600">
                            <li className="flex items-start gap-2">
                                <span className="bg-violet-100 text-violet-600 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5">1</span>
                                Scan the Printer Chassis Serial.
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="bg-violet-100 text-violet-600 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5">2</span>
                                Scan Board Serial and Bluetooth ID.
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="bg-violet-100 text-violet-600 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold mt-0.5">3</span>
                                Click Register or press Enter.
                            </li>
                        </ul>
                    </div>
                </div>
            </div>

            <TemplatePreviewModal
                isOpen={printPreview.isOpen}
                onClose={() => setPrintPreview({ ...printPreview, isOpen: false })}
                data={printPreview.data}
                labelType={printPreview.type}
                templateName={(printPreview.type === 'printer' ? (settings?.printerTemplate || '') : (settings?.boxTemplate || ''))}
                printerName={(printPreview.type === 'printer' ? settings?.printerLabelPrinter : settings?.boxLabelPrinter) || settings?.selectedPrinter || 'POSTEK C168/300+ (Copy 2)'}
                onTypeChange={(type) => setPrintPreview(prev => ({ ...prev, type }))}
                onConfirm={(copies) => {
                    const template = (printPreview.type === 'printer' ? (settings?.printerTemplate || '') : (settings?.boxTemplate || ''));
                    if (!template) {
                        showAlert({
                            title: 'Template Required',
                            message: `No ${printPreview.type === 'printer' ? 'Printer' : 'Box'} Label template selected in Master Data. Please upload a template in Master Data first.`,
                            type: 'warning'
                        });
                        return false;
                    }
                    const printer = (printPreview.type === 'printer' ? settings?.printerLabelPrinter : settings?.boxLabelPrinter) || settings?.selectedPrinter || 'POSTEK C168/300+ (Copy 2)';
                    return printLabel(template, printPreview.data, copies, printer);
                }}
            />
        </div>
    );
};

export default AssemblePage;
