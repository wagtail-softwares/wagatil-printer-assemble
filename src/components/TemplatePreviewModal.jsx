import { X, Printer, CheckCircle, Loader2, AlertCircle, RefreshCw, Minus, Plus } from 'lucide-react';
import { useState, useEffect } from 'react';
import { getPreviewImage } from '../utils/printService';
import PrinterLabel from './PrinterLabel';

const TemplatePreviewModal = ({ isOpen, onClose, data, templateName, printerName, labelType, onConfirm, onTypeChange }) => {
    const [printStatus, setPrintStatus] = useState('idle'); // idle, printing, success, error
    const [previewImg, setPreviewImg] = useState(null);
    const [loadingPreview, setLoadingPreview] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [copies, setCopies] = useState(1);

    useEffect(() => {
        if (isOpen && data && templateName) {
            setPrintStatus('idle');
            setCopies(1);
            loadPreview();
        }
    }, [isOpen, data, templateName, printerName]);

    const loadPreview = async () => {
        setLoadingPreview(true);
        setPreviewImg(null); // Clear old preview first so stale image never shows

        const safetyTimer = setTimeout(() => {
            setLoadingPreview(false);
        }, 500);

        try {
            const img = await getPreviewImage(templateName, data, printerName);
            if (img) {
                setPreviewImg(img);
            } else {
                setPreviewImg(null);
            }
        } catch (err) {
            console.error('Error loading preview image:', err);
            setPreviewImg(null);
        } finally {
            clearTimeout(safetyTimer);
            setLoadingPreview(false);
        }
    };

    const handleCopiesChange = (delta) => {
        setCopies(prev => Math.max(1, Math.min(99, prev + delta)));
    };

    if (!isOpen || !data) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-brand-fade-in flex flex-col">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center text-violet-600 shadow-inner">
                            <Printer size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base font-black text-gray-900 tracking-tight">Label Preview</h3>
                                {labelType && (
                                    <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest shadow-sm border ${
                                        labelType === 'printer' 
                                            ? 'bg-violet-100 text-violet-700 border-violet-200' 
                                            : 'bg-teal-100 text-teal-700 border-teal-200'
                                    }`}>
                                        {labelType === 'printer' ? 'Printer' : 'Box'}
                                    </span>
                                )}
                            </div>
                            <p className="text-[10px] text-gray-500 font-medium">Review layout and data before printing</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-gray-200 rounded-full transition-colors text-gray-400 hover:text-gray-600">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-4 space-y-3 flex-1 overflow-y-auto">
                    {/* Label Type Switcher (Internal) - Moved to Top */}
                    {onTypeChange && (
                        <div className="flex p-1 bg-gray-100 rounded-xl gap-1">
                            <button
                                onClick={() => {
                                    setPrintStatus('idle');
                                    setErrorMessage('');
                                    onTypeChange('printer');
                                }}
                                className={`flex-1 flex items-center justify-center py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                                    labelType === 'printer' 
                                        ? 'bg-white text-violet-600 shadow-sm' 
                                        : 'text-gray-500 hover:bg-gray-50'
                                }`}
                            >
                                Printer Label
                            </button>
                            <button
                                onClick={() => {
                                    setPrintStatus('idle');
                                    setErrorMessage('');
                                    onTypeChange('box');
                                }}
                                className={`flex-1 flex items-center justify-center py-1.5 rounded-lg font-bold text-[11px] transition-all ${
                                    labelType === 'box' 
                                        ? 'bg-white text-teal-600 shadow-sm' 
                                        : 'text-gray-500 hover:bg-gray-50'
                                }`}
                            >
                                Box Label
                            </button>
                        </div>
                    )}

                    <div className="bg-violet-50/50 p-2.5 rounded-xl border border-violet-100 grid grid-cols-4 gap-2">
                        <div>
                            <p className="text-[9px] font-bold text-violet-600 uppercase tracking-wider">Model</p>
                            <p className="font-bold text-[11px] text-gray-900 truncate">{data.printerModel || '-'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-violet-600 uppercase tracking-wider">Part No</p>
                            <p className="font-bold text-[11px] text-gray-900 truncate">{data.partNo || '-'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-violet-600 uppercase tracking-wider">Serial No</p>
                            <p className="font-bold font-mono text-[11px] text-gray-900 truncate">{data.printerSerial || data.serialNumber || '-'}</p>
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-violet-600 uppercase tracking-wider">Resolution</p>
                            <p className="font-bold text-[11px] text-gray-900 truncate">{data.resolution || '203 DPI'}</p>
                        </div>
                    </div>

                    {/* Printer routing indicator */}
                    <div className={`p-2.5 rounded-xl border flex items-center gap-3 ${
                        labelType === 'box' 
                            ? 'bg-teal-50/50 border-teal-100' 
                            : 'bg-indigo-50/50 border-indigo-100'
                    }`}>
                        <Printer size={12} className={labelType === 'box' ? 'text-teal-600' : 'text-indigo-600'} />
                        <div className="flex-1 flex justify-between items-center">
                            <div>
                                <p className={`text-[9px] font-bold uppercase tracking-wider ${
                                    labelType === 'box' ? 'text-teal-600' : 'text-indigo-600'
                                }`}>Target Printer & Template</p>
                                <p className="font-bold text-[11px] text-gray-900">
                                    {printerName || 'System Default Printer'} <span className="font-mono text-gray-500 font-normal">({templateName})</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gray-50 rounded-2xl p-3 flex flex-col items-center justify-center min-h-[180px] border border-gray-200 relative overflow-hidden">
                        {loadingPreview ? (
                            <div className="flex flex-col items-center gap-2 py-8">
                                <RefreshCw className="w-6 h-6 animate-spin text-violet-500" />
                                <p className="text-[11px] font-bold text-gray-600">Fetching template layout...</p>
                            </div>
                        ) : previewImg ? (
                            <div className="flex flex-col items-center gap-1.5 w-full">
                                <img 
                                    src={previewImg} 
                                    alt="Uploaded Template Preview" 
                                    className="max-w-full h-auto shadow-md rounded-sm border border-gray-300 animate-fade-in max-h-[220px] object-contain"
                                />
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                        ✓ Uploaded Template Design ({templateName})
                                    </span>
                                    <button
                                        onClick={loadPreview}
                                        title="Refresh preview"
                                        className="text-[9px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full border border-violet-200 hover:bg-violet-100 flex items-center gap-1 transition-colors"
                                    >
                                        <RefreshCw size={9} /> Refresh
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-2 w-full">
                                <div className="transform scale-95 origin-center shadow-lg border border-gray-300 bg-white rounded-sm">
                                    <PrinterLabel data={data} />
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[9px] font-bold text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full border border-violet-200">
                                        ⚡ Vector Layout Preview
                                    </span>
                                    <button onClick={loadPreview} className="text-[9px] font-bold text-gray-500 hover:text-violet-600 underline">
                                        Retry Thermal Render
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Copies selector */}
                    <div className="bg-gray-50/50 rounded-xl border border-gray-100 p-2.5 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold text-gray-800">Number of Copies</p>
                            <p className="text-[9px] text-gray-500">How many labels to print</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handleCopiesChange(-1)}
                                disabled={copies <= 1}
                                className="w-7 h-7 rounded-lg bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                            >
                                <Minus size={12} className="text-gray-700" />
                            </button>
                            <input
                                type="number"
                                min={1}
                                max={99}
                                value={copies}
                                onChange={e => setCopies(Math.max(1, Math.min(99, parseInt(e.target.value) || 1)))}
                                className="w-10 text-center text-base font-bold text-violet-700 bg-white border border-violet-100 rounded-lg py-0.5 outline-none focus:ring-2 focus:ring-violet-400"
                            />
                            <button
                                onClick={() => handleCopiesChange(1)}
                                disabled={copies >= 99}
                                className="w-7 h-7 rounded-lg bg-violet-600 border border-violet-700 flex items-center justify-center hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                            >
                                <Plus size={12} className="text-white" />
                            </button>
                        </div>
                    </div>


                    {printStatus === 'error' && (
                        <div className="bg-red-50 p-2.5 rounded-xl border border-red-100 flex items-start gap-2">
                            <AlertCircle className="w-3.5 h-3.5 text-red-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="text-[11px] font-bold text-red-900">Printing Failed</p>
                                <p className="text-[9px] text-red-700">{errorMessage || 'Check connection'}</p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-3 border-t border-gray-100 bg-gray-50/50 flex gap-2">
                    <button
                        onClick={onClose}
                        disabled={printStatus === 'printing'}
                        className="flex-1 py-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                        {printStatus === 'success' ? 'Close' : 'Cancel'}
                    </button>
                    <button
                        onClick={async () => {
                            setPrintStatus('printing');
                            setErrorMessage('');
                            try {
                                const success = await onConfirm(copies);
                                if (success) {
                                    setPrintStatus('success');
                                    setTimeout(() => {
                                        setPrintStatus('idle');
                                    }, 3000);
                                } else {
                                    setPrintStatus('error');
                                    setErrorMessage('Could not connect to WagLabel Print Service. Ensure WagLabelWebPrintService.exe is running on port 10606.');
                                }
                            } catch (err) {
                                setPrintStatus('error');
                                setErrorMessage(err.message || 'Printing failed');
                            }
                        }}
                        disabled={printStatus === 'printing'}
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-xl shadow-lg transition-all ${
                            printStatus === 'success' ? 'bg-green-600 text-white shadow-green-100' : 
                            printStatus === 'error' ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-100' :
                            'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-100'
                        }`}
                    >
                        {printStatus === 'printing' ? (
                            <Loader2 size={14} className="animate-spin" />
                        ) : printStatus === 'success' ? (
                            <CheckCircle size={14} />
                        ) : printStatus === 'error' ? (
                            <RefreshCw size={14} />
                        ) : (
                            <Printer size={14} />
                        )}
                        {printStatus === 'printing' ? `Printing...` : 
                         printStatus === 'success' ? 'Sent to Printer!' : 
                         printStatus === 'error' ? 'Retry Printing' : 
                         `Print Now`}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TemplatePreviewModal;
