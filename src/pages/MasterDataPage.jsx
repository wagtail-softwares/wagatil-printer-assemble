import { useState, useEffect } from 'react';
import { Plus, Trash2, Database, Settings2, RefreshCw, Upload, FileCode, Save, ListChecks } from 'lucide-react';
import { useAssemblyData } from '../hooks/useAssemblyData';
import { usePopup } from '../context/PopupContext';
import { getApiUrl } from '../config';

const MasterDataItem = ({ item, onDelete }) => (
    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100 group hover:border-violet-200 hover:bg-white transition-all">
        <span className="text-gray-700 font-medium">{item}</span>
        <button
            onClick={() => onDelete(item)}
            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
            title="Delete Item"
        >
            <Trash2 size={16} />
        </button>
    </div>
);

const MasterDataSection = ({ title, icon: Icon, items, onAdd, onDelete, placeholder }) => {
    const [newItem, setNewItem] = useState('');

    const handleAdd = (e) => {
        e.preventDefault();
        if (newItem.trim()) {
            onAdd(newItem.trim());
            setNewItem('');
        }
    };

    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col h-full">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-violet-100 rounded-lg">
                    <Icon className="w-5 h-5 text-violet-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">{title}</h2>
            </div>

            <form onSubmit={handleAdd} className="flex gap-2 mb-6">
                <input
                    type="text"
                    placeholder={placeholder}
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none transition-all"
                />
                <button
                    type="submit"
                    className="p-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-all shadow-md shadow-violet-100"
                >
                    <Plus size={20} />
                </button>
            </form>

            <div className="space-y-2 overflow-y-auto max-h-64 flex-1 pr-1 custom-scrollbar">
                {items && items.length > 0 ? (
                    items.map((item) => (
                        <MasterDataItem key={item} item={item} onDelete={onDelete} />
                    ))
                ) : (
                    <p className="text-center py-8 text-gray-400 text-sm">No items added yet</p>
                )}
            </div>
        </div>
    );
};

const MasterDataPage = () => {
    const {
        printerModels,
        partNumbers,
        resolutions,
        addMasterItem,
        deleteMasterItem,
        uploadTemplate,
        selectTemplate,
        deleteTemplate,
        clearAllTemplates,
        savePrinterSelection,
        settings,
        availableTemplates,
        loading
    } = useAssemblyData();

    const { showAlert, showConfirm } = usePopup();

    const [printers, setPrinters] = useState([]);
    const [loadingPrinters, setLoadingPrinters] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [printerLabelPrinter, setPrinterLabelPrinter] = useState('');
    const [boxLabelPrinter, setBoxLabelPrinter] = useState('');
    const [nextSerialStart, setNextSerialStart] = useState(1);
    const [pageError, setPageError] = useState(null);

    const fetchPrinters = async () => {
        setLoadingPrinters(true);
        try {
            let printerList = [];
            // Try fetching from local Node backend first
            try {
                const localRes = await fetch('http://localhost:5500/api/system/list-printers');
                if (localRes.ok) {
                    const lData = await localRes.json();
                    if (lData.printers && lData.printers.length > 0) {
                        printerList = lData.printers;
                    }
                }
            } catch (e) {}

            if (printerList.length === 0) {
                const response = await fetch(`${getApiUrl()}/system/list-printers`);
                if (response.ok) {
                    const data = await response.json();
                    printerList = data.printers || [];
                }
            }

            // Fallback list of thermal printers if API fetch yields empty array
            if (printerList.length === 0) {
                printerList = [
                    "iDPRT iT4B (300 dpi)",
                    "Wagtail CT-200",
                    "Wagtail CT-200U",
                    "Wagtail CT-300",
                    "TSC TE244",
                    "TSC TTP-244 Pro",
                    "Zebra ZD220",
                    "Zebra ZT230",
                    "Godex G500",
                    "Honeywell PC42t"
                ];
            }

            setPrinters(printerList);
        } catch (error) {
            console.error('Error fetching printers:', error);
            setPrinters([
                "iDPRT iT4B (300 dpi)",
                "Wagtail CT-200",
                "Wagtail CT-200U",
                "Wagtail CT-300",
                "TSC TE244",
                "TSC TTP-244 Pro",
                "Zebra ZD220",
                "Zebra ZT230"
            ]);
        } finally {
            setLoadingPrinters(false);
        }
    };

    const [printerTemplate, setPrinterTemplate] = useState('');
    const [boxTemplate, setBoxTemplate] = useState('');

    const handleSavePrinters = async () => {
        setIsSaving(true);
        try {
            const success = await savePrinterSelection({
                printerLabelPrinter,
                boxLabelPrinter,
                printerTemplate: printerTemplate || settings?.printerTemplate || '',
                boxTemplate: boxTemplate || settings?.boxTemplate || '',
                selectedPrinter: printerLabelPrinter,
                nextSerialStart: parseInt(nextSerialStart, 10) || 1
            });
            if (success) {
                showAlert({ title: 'Settings Saved', message: 'Printer Settings & Label Templates saved successfully!', type: 'save' });
            } else {
                showAlert({ title: 'Save Failed', message: 'Failed to save settings.', type: 'error' });
            }
        } catch (err) {
            setPageError('Failed to save settings: ' + err.message);
        } finally {
            setIsSaving(false);
        }
    };

    useEffect(() => {
        if (settings) {
            setPrinterLabelPrinter(settings.printerLabelPrinter || '');
            setBoxLabelPrinter(settings.boxLabelPrinter || '');
            setNextSerialStart(settings.nextSerialStart || 1);
            setPrinterTemplate(settings.printerTemplate || '');
            setBoxTemplate(settings.boxTemplate || '');
        }
    }, [settings]);

    useEffect(() => {
        fetchPrinters();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <RefreshCw className="w-8 h-8 animate-spin mb-4 text-violet-500" />
                <p className="text-lg font-medium">Loading Master Data...</p>
                <p className="text-sm mt-2 text-gray-300">Connecting to MongoDB database...</p>
            </div>
        );
    }

    if (pageError) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-red-400">
                <p className="text-lg font-medium">Error: {pageError}</p>
                <button onClick={() => setPageError(null)} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl">Retry</button>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Master Data</h1>
                    <p className="text-gray-500 mt-1 font-medium">Manage dropdown options for the assembly forms</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <MasterDataSection
                    title="Printer Models"
                    icon={Database}
                    items={printerModels || []}
                    onAdd={(item) => addMasterItem('models', item)}
                    onDelete={(item) => deleteMasterItem('models', item)}
                    placeholder="New Model..."
                />

                <MasterDataSection
                    title="Part Numbers"
                    icon={ListChecks}
                    items={partNumbers || []}
                    onAdd={(item) => addMasterItem('partNumbers', item)}
                    onDelete={(item) => deleteMasterItem('partNumbers', item)}
                    placeholder="New Part No..."
                />

                <MasterDataSection
                    title="Resolutions"
                    icon={Settings2}
                    items={resolutions || []}
                    onAdd={(item) => addMasterItem('resolutions', item)}
                    onDelete={(item) => deleteMasterItem('resolutions', item)}
                    placeholder="New Resolution..."
                />
            </div>

            {/* Next Serial Start only - printers are now inside Template cards */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mt-8 flex flex-col sm:flex-row items-center gap-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 rounded-lg">
                        <Plus className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">Next Serial Start</h2>
                        <p className="text-xs text-gray-500">Starting number for generated serials</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 ml-auto">
                    <input
                        type="number"
                        min="1"
                        value={nextSerialStart}
                        onChange={(e) => setNextSerialStart(parseInt(e.target.value, 10) || 1)}
                        className="w-36 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-center font-bold text-lg"
                    />
                    <button
                        onClick={handleSavePrinters}
                        disabled={isSaving}
                        className={`px-6 py-2.5 text-white font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 ${
                            isSaving ? 'bg-gray-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                    >
                        {isSaving ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18} />}
                        {isSaving ? 'Saving...' : 'Save'}
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 mt-8">
                <div className="flex items-center justify-between gap-3 mb-8">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-violet-100 rounded-lg">
                            <Upload className="w-5 h-5 text-violet-600" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">Template Management</h2>
                            <p className="text-sm text-gray-500">Select active .yix template or upload a new template file</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {availableTemplates && availableTemplates.length > 0 && (
                            <button
                                onClick={async () => {
                                    const confirmed = await showConfirm({ title: 'Clear All Templates', message: 'Are you sure you want to delete ALL uploaded templates?', type: 'delete' });
                                    if (confirmed) {
                                        await clearAllTemplates();
                                        setPrinterTemplate('');
                                        setBoxTemplate('');
                                    }
                                }}
                                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs rounded-xl border border-rose-200 flex items-center gap-2 transition-all"
                            >
                                <Trash2 size={15} />
                                Clear All Templates
                            </button>
                        )}
                        <button
                            onClick={handleSavePrinters}
                            disabled={isSaving}
                            className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-all"
                        >
                            <Save size={16} />
                            Save Active Templates
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Printer Label Template */}
                    <div className="space-y-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <FileCode className="text-violet-600" size={20} />
                                <h3 className="font-bold text-gray-800">Printer Label Template & Printer</h3>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                ✓ Active
                            </span>
                        </div>
                        <div className="flex flex-col gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-500">Active .yix Template:</label>
                                <div className="flex gap-2">
                                    <select
                                        value={printerTemplate}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPrinterTemplate(val);
                                            if (val) selectTemplate('printer', val);
                                        }}
                                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 text-sm font-medium outline-none transition-all"
                                    >
                                        <option value="">-- Select Template --</option>
                                        {Array.from(new Set([
                                            ...(availableTemplates || []),
                                            printerTemplate,
                                            "WAGTAIL PRINTER LABEL.yix"
                                        ].filter(Boolean))).map(tmpl => (
                                            <option key={tmpl} value={tmpl}>{tmpl}</option>
                                        ))}
                                    </select>
                                    {printerTemplate && (
                                        <button
                                            title="Delete selected template"
                                            onClick={async () => {
                                                const confirmed = await showConfirm({ title: 'Delete Template', message: `Delete template "${printerTemplate}"?`, type: 'delete' });
                                                if (confirmed) {
                                                    await deleteTemplate(printerTemplate);
                                                    setPrinterTemplate('');
                                                }
                                            }}
                                            className="p-2.5 text-rose-500 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 transition-all"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-500">Assigned Target Printer:</label>
                                <select
                                    value={printerLabelPrinter}
                                    onChange={(e) => setPrinterLabelPrinter(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 text-sm font-medium outline-none transition-all"
                                >
                                    <option value="">Auto (Default Printer)</option>
                                    {printers.map(printer => (
                                        <option key={printer} value={printer}>{printer}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="pt-2 border-t border-gray-200">
                                <label className="flex items-center justify-center gap-2 w-full py-2.5 bg-white border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-all group">
                                    <Upload size={16} className="text-gray-400 group-hover:text-violet-500" />
                                    <span className="text-sm font-medium text-gray-600 group-hover:text-violet-700">Upload New .yix Template</span>
                                    <input
                                        type="file"
                                        className="hidden"
                                        accept=".yix,.xml"
                                        onChange={async (e) => {
                                            const file = e.target.files[0];
                                            if (file) {
                                                setPrinterTemplate(file.name);
                                                await uploadTemplate('printer', file);
                                                e.target.value = '';
                                            }
                                        }}
                                    />
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Box Label Template */}
                    <div className="space-y-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <FileCode className="text-teal-600" size={20} />
                                <h3 className="font-bold text-gray-800">Box Label Template & Printer</h3>
                            </div>
                            <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                                ✓ Active
                            </span>
                        </div>
                        <div className="flex flex-col gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-500">Active .yix Template:</label>
                                <div className="flex gap-2">
                                    <select
                                        value={boxTemplate}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setBoxTemplate(val);
                                            if (val) selectTemplate('box', val);
                                        }}
                                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 text-sm font-medium outline-none transition-all"
                                    >
                                        <option value="">-- Select Template --</option>
                                        {Array.from(new Set([
                                            ...(availableTemplates || []),
                                            boxTemplate,
                                            "WAG PRINT BOX.yix"
                                        ].filter(Boolean))).map(tmpl => (
                                            <option key={tmpl} value={tmpl}>{tmpl}</option>
                                        ))}
                                    </select>
                                    {boxTemplate && (
                                        <button
                                            title="Delete selected template"
                                            onClick={async () => {
                                                const confirmed = await showConfirm({ title: 'Delete Template', message: `Delete template "${boxTemplate}"?`, type: 'delete' });
                                                if (confirmed) {
                                                    await deleteTemplate(boxTemplate);
                                                    setBoxTemplate('');
                                                }
                                            }}
                                            className="p-2.5 text-rose-500 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 transition-all"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-500">Assigned Target Printer:</label>
                                <select
                                    value={boxLabelPrinter}
                                    onChange={(e) => setBoxLabelPrinter(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 text-sm font-medium outline-none transition-all"
                                >
                                    <option value="">Auto (Default Printer)</option>
                                    {printers.map(printer => (
                                        <option key={printer} value={printer}>{printer}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="pt-2 border-t border-gray-200">
                                <label className="flex items-center justify-center gap-2 w-full py-2.5 bg-white border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-teal-400 hover:bg-teal-50 transition-all group">
                                    <Upload size={16} className="text-gray-400 group-hover:text-teal-500" />
                                    <span className="text-sm font-medium text-gray-600 group-hover:text-teal-700">Upload New .yix Template</span>
                                    <input
                                        type="file"
                                        className="hidden"
                                        accept=".yix,.xml"
                                        onChange={async (e) => {
                                            const file = e.target.files[0];
                                            if (file) {
                                                setBoxTemplate(file.name);
                                                await uploadTemplate('box', file);
                                                e.target.value = '';
                                            }
                                        }}
                                    />
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MasterDataPage;
