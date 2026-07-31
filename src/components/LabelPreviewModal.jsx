import { useRef, useState } from 'react';
import { X, Printer, Settings2, RotateCcw, Eye, Type, LayoutTemplate, MousePointerClick } from 'lucide-react';
import PrinterLabel from './PrinterLabel';
import { useReactToPrint } from 'react-to-print';

const LabelPreviewModal = ({ isOpen, onClose, data }) => {
    const componentRef = useRef();
    const [activeTab, setActiveTab] = useState('layout');
    const [selectedId, setSelectedId] = useState(null);

    // Default Configuration
    const defaultConfig = {
        width: 100,
        height: 75,
        customText: '',
        fontSizeScale: 1,
        barcodeHeight: 40,
        // Visibility
        showHeader: true,
        showModel: true,
        showLogo: true,
        showSN: true,
        showPN: true,
        showDate: true,
        showMRP: true,
        showFooter: true,
        showCompliance: true,
        // Text Overrides
        textOverrides: {
            modelLabel: "Label Printer",
            logoText: "WAGTAIL",
            mrpPrice: "₹29600/-",
            addressText: "WAGTAIL TECHNOLOGIES INDIA PRIVATE LIMITED\nNo M-3B, Thiru-Vi-Ka Industrial Estate,\nGuindy, Chennai- 600032, Tamilnadu, India\nEmail : mail@wagtailgroups.com\nwww.wagtailgroups.com\nCustomer Care : +91 7200057275"
        },
        // Advanced Positioning
        elementStyles: {}, // { id: { x, y, scale } }
        customImages: []   // { id, src, width, height }
    };

    const [config, setConfig] = useState(defaultConfig);

    const handlePrint = useReactToPrint({
        content: () => componentRef.current,
        onAfterPrint: () => onClose(),
        pageStyle: `
            @page {
                margin: 0;
                size: auto;
            }
            body {
                margin: 0;
                -webkit-print-color-adjust: exact;
            }
        `
    });

    const handleReset = () => {
        setConfig(defaultConfig);
        setSelectedId(null);
    };

    const handleElementSelect = (id) => {
        setSelectedId(id);
        setActiveTab('properties'); // Switch to properties tab on click
    };

    const updateOverride = (key, value) => {
        setConfig(prev => ({
            ...prev,
            textOverrides: {
                ...prev.textOverrides,
                [key]: value
            }
        }));
    };

    // New: Handle Style Configuration (X, Y, Scale)
    const handleStyleChange = (id, property, value) => {
        setConfig(prev => ({
            ...prev,
            elementStyles: {
                ...prev.elementStyles,
                [id]: {
                    ...(prev.elementStyles[id] || { x: 0, y: 0, scale: 1 }),
                    [property]: parseFloat(value)
                }
            }
        }));
    };

    // New: Handle Image Upload
    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const newImage = {
                    id: `img_${Date.now()}`,
                    src: event.target.result,
                    width: 50, // Default width
                    height: 50
                };
                setConfig(prev => ({
                    ...prev,
                    customImages: [...prev.customImages, newImage]
                }));
            };
            reader.readAsDataURL(file);
        }
    };

    if (!isOpen || !data) return null;

    // Helper to render a toggle switch
    const Toggle = ({ label, checked, onChange }) => (
        <label className="flex items-center justify-between p-3 border border-gray-100 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
            <span className="text-sm font-medium text-gray-700">{label}</span>
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
            />
        </label>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl overflow-hidden animate-brand-fade-in flex flex-col md:flex-row max-h-[90vh]">

                {/* Visual Preview Section (Left/Top) */}
                <div
                    className="flex-1 bg-gray-100 p-8 flex flex-col items-center justify-center relative min-h-[400px]"
                    onClick={() => setSelectedId(null)} // Deselect on background click
                >
                    <h3 className="absolute top-4 left-6 text-sm font-bold text-gray-400 uppercase tracking-widest">Preview</h3>
                    <p className="absolute bottom-4 text-xs font-medium text-violet-500 bg-violet-50 px-3 py-1 rounded-full animate-pulse border border-violet-100">
                        ✨ Tip: Click on any label element to edit it
                    </p>

                    {/* Scale wrapper to fit larger labels if needed */}
                    <div className="transform scale-100 shadow-xl ring-1 ring-gray-900/5 bg-white origin-center transition-all duration-300">
                        <PrinterLabel
                            ref={componentRef}
                            data={data}
                            config={config}
                            selectedId={selectedId}
                            onSelect={handleElementSelect}
                        />
                    </div>
                </div>

                {/* Customization Panel (Right/Bottom) */}
                <div className="w-full md:w-96 bg-white border-l border-gray-100 flex flex-col shadow-[-10px_0_20px_-10px_rgba(0,0,0,0.05)] z-20">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <div className="flex items-center gap-2">
                            <Settings2 size={20} className="text-violet-600" />
                            <h3 className="text-lg font-bold text-gray-900 font-nulshock">BarTender Mode</h3>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500 hover:text-gray-700"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* Tabs */}
                    <div className="flex border-b border-gray-100 overflow-x-auto no-scrollbar">
                        <button
                            onClick={() => setActiveTab('properties')}
                            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 min-w-[80px] ${activeTab === 'properties' ? 'text-violet-600 border-b-2 border-violet-600 bg-violet-50/50' : selectedId ? 'text-violet-500 hover:bg-violet-50/30' : 'text-gray-400 hover:bg-gray-50'}`}
                        >
                            <MousePointerClick size={14} /> Props
                        </button>
                        <button
                            onClick={() => setActiveTab('layout')}
                            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 min-w-[80px] ${activeTab === 'layout' ? 'text-violet-600 border-b-2 border-violet-600 bg-violet-50/50' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            <LayoutTemplate size={14} /> Layout
                        </button>
                        <button
                            onClick={() => setActiveTab('visibility')}
                            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 min-w-[80px] ${activeTab === 'visibility' ? 'text-violet-600 border-b-2 border-violet-600 bg-violet-50/50' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            <Eye size={14} /> View
                        </button>
                        <button
                            onClick={() => setActiveTab('style')}
                            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 min-w-[80px] ${activeTab === 'style' ? 'text-violet-600 border-b-2 border-violet-600 bg-violet-50/50' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            <Type size={14} /> Style
                        </button>
                    </div>

                    <div className="p-6 space-y-6 flex-1 overflow-y-auto">

                        {/* PROPERTIES TAB (Context Aware) */}
                        {activeTab === 'properties' && (
                            <div className="space-y-6 fade-in">
                                {!selectedId ? (
                                    <div className="text-center py-10 opacity-50">
                                        <MousePointerClick size={48} className="mx-auto text-gray-300 mb-4" />
                                        <p className="text-sm font-medium text-gray-500">Select an element on the label<br />to edit its properties.</p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center justify-between border-b border-violet-100 pb-2 mb-4">
                                            <span className="text-xs font-bold text-violet-600 uppercase tracking-widest">
                                                Editing: {selectedId.startsWith('img_') ? 'Custom Image' : selectedId.replace('_', ' ')}
                                            </span>
                                            <button
                                                onClick={() => setSelectedId(null)}
                                                className="text-[10px] text-gray-400 hover:text-gray-600 underline"
                                            >
                                                Unselect
                                            </button>
                                        </div>

                                        {/* Common Transformations for ALL Selected Elements */}
                                        <div className="space-y-4">
                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Position & Size</h4>
                                            {(() => {
                                                const currentStyle = config.elementStyles[selectedId] || { x: 0, y: 0, scale: 1 };
                                                return (
                                                    <>
                                                        {/* X Position */}
                                                        <div className="space-y-2">
                                                            <div className="flex justify-between text-xs">
                                                                <span className="text-gray-600">Horizontal (X)</span>
                                                                <span className="font-mono text-gray-500">{currentStyle.x}px</span>
                                                            </div>
                                                            <input
                                                                type="range" min="-100" max="100" step="1"
                                                                value={currentStyle.x}
                                                                onChange={(e) => handleStyleChange(selectedId, 'x', e.target.value)}
                                                                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                                            />
                                                        </div>

                                                        {/* Y Position */}
                                                        <div className="space-y-2">
                                                            <div className="flex justify-between text-xs">
                                                                <span className="text-gray-600">Vertical (Y)</span>
                                                                <span className="font-mono text-gray-500">{currentStyle.y}px</span>
                                                            </div>
                                                            <input
                                                                type="range" min="-100" max="100" step="1"
                                                                value={currentStyle.y}
                                                                onChange={(e) => handleStyleChange(selectedId, 'y', e.target.value)}
                                                                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                                            />
                                                        </div>

                                                        {/* Scale */}
                                                        <div className="space-y-2">
                                                            <div className="flex justify-between text-xs">
                                                                <span className="text-gray-600">Scale</span>
                                                                <span className="font-mono text-gray-500">{currentStyle.scale}x</span>
                                                            </div>
                                                            <input
                                                                type="range" min="0.1" max="3" step="0.1"
                                                                value={currentStyle.scale}
                                                                onChange={(e) => handleStyleChange(selectedId, 'scale', e.target.value)}
                                                                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                                            />
                                                        </div>
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        <div className="h-px bg-gray-100 my-4" />

                                        {selectedId === 'header' && (
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="text-xs text-gray-500 mb-1 block">Company Logo Text</label>
                                                    <input
                                                        type="text"
                                                        value={config.textOverrides.logoText}
                                                        onChange={(e) => updateOverride('logoText', e.target.value)}
                                                        className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm font-bold"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-xs text-gray-500 mb-1 block">Subtitle Label</label>
                                                    <input
                                                        type="text"
                                                        value={config.textOverrides.modelLabel}
                                                        onChange={(e) => updateOverride('modelLabel', e.target.value)}
                                                        className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm"
                                                    />
                                                </div>
                                                <Toggle label="Show Header" checked={config.showHeader} onChange={(v) => setConfig({ ...config, showHeader: v })} />
                                            </div>
                                        )}

                                        {selectedId === 'foofter_address' && (
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="text-xs text-gray-500 mb-1 block">Address Block</label>
                                                    <textarea
                                                        rows={6}
                                                        value={config.textOverrides.addressText}
                                                        onChange={(e) => updateOverride('addressText', e.target.value)}
                                                        className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-xs font-mono"
                                                    />
                                                </div>
                                                <Toggle label="Show Compliance Icons" checked={config.showCompliance} onChange={(v) => setConfig({ ...config, showCompliance: v })} />
                                            </div>
                                        )}

                                        {selectedId === 'mrp_section' && (
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="text-xs text-gray-500 mb-1 block">MRP Price Text</label>
                                                    <input
                                                        type="text"
                                                        value={config.textOverrides.mrpPrice}
                                                        onChange={(e) => updateOverride('mrpPrice', e.target.value)}
                                                        className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm font-bold"
                                                    />
                                                </div>
                                                <Toggle label="Show MRP" checked={config.showMRP} onChange={(v) => setConfig({ ...config, showMRP: v })} />
                                            </div>
                                        )}

                                        {(selectedId === 'sn_section' || selectedId === 'pn_section') && (
                                            <div className="space-y-4">
                                                <div className="space-y-3">
                                                    <label className="text-xs text-gray-500 mb-1 block">Barcode Height</label>
                                                    <div className="flex items-center gap-3">
                                                        <input
                                                            type="range"
                                                            min="20"
                                                            max="80"
                                                            step="5"
                                                            value={config.barcodeHeight}
                                                            onChange={(e) => setConfig({ ...config, barcodeHeight: Number(e.target.value) })}
                                                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                                        />
                                                        <span className="text-xs font-bold text-gray-600">{config.barcodeHeight}px</span>
                                                    </div>
                                                </div>
                                                <Toggle label="Visible" checked={selectedId === 'sn_section' ? config.showSN : config.showPN} onChange={(v) => setConfig(selectedId === 'sn_section' ? { ...config, showSN: v } : { ...config, showPN: v })} />
                                            </div>
                                        )}

                                        {/* Generic Fallback */}
                                        {!['header', 'foofter_address', 'mrp_section', 'sn_section', 'pn_section'].includes(selectedId) && (
                                            <div className="text-sm text-gray-500 italic">
                                                Adjust global styles or visibility for this element in other tabs.
                                                <div className="mt-4 pt-4 border-t border-gray-100">
                                                    <label className="text-xs text-gray-500 mb-1 block">Visibility</label>
                                                    {/* Simple toggle mapping attempt */}
                                                    <button
                                                        onClick={() => setActiveTab('visibility')}
                                                        className="text-violet-600 font-bold hover:underline"
                                                    >
                                                        Go to Visibility Settings
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {/* LAYOUT TAB */}
                        {activeTab === 'layout' && (
                            <div className="space-y-6 fade-in">
                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-gray-700 uppercase tracking-wide">Dimensions (mm)</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-xs text-gray-500 mb-1 block">Width</label>
                                            <input
                                                type="number"
                                                value={config.width}
                                                onChange={(e) => setConfig({ ...config, width: Number(e.target.value) })}
                                                className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm font-bold text-center"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs text-gray-500 mb-1 block">Height</label>
                                            <input
                                                type="number"
                                                value={config.height}
                                                onChange={(e) => setConfig({ ...config, height: Number(e.target.value) })}
                                                className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm font-bold text-center"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-gray-700 uppercase tracking-wide">Content</label>
                                    <div>
                                        <label className="text-xs text-gray-500 mb-1 block">Custom Text Label</label>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="e.g. WiFi, BT, QC Pass"
                                                value={config.customText}
                                                onChange={(e) => setConfig({ ...config, customText: e.target.value })}
                                                className="flex-1 p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none text-sm"
                                            />
                                            {config.customText && (
                                                <button
                                                    onClick={() => { setSelectedId('custom_text'); setActiveTab('properties'); }} // Fake selection for custom text
                                                    className="p-2 bg-violet-50 text-violet-600 rounded-lg hover:bg-violet-100"
                                                >
                                                    <MousePointerClick size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4 pt-4 border-t border-gray-100">
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Assets</h4>
                                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer bg-gray-50 hover:bg-violet-50 hover:border-violet-300 transition-colors">
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <div className="p-2 bg-white rounded-full shadow-sm mb-2"><img src="https://api.iconify.design/lucide:image-plus.svg" alt="upload" className="w-5 h-5 text-gray-400" /></div>
                                            <p className="text-xs text-gray-500"><span className="font-semibold">Click to upload</span> custom image</p>
                                        </div>
                                        <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                                    </label>
                                    <div className="text-[10px] text-gray-400 text-center">
                                        Uploaded images can be selected and moved/resized in the Properties tab.
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* VISIBILITY TAB */}
                        {activeTab === 'visibility' && (
                            <div className="space-y-3 fade-in grid grid-cols-1 gap-2">
                                <Toggle label="Show Header" checked={config.showHeader} onChange={(v) => setConfig({ ...config, showHeader: v })} />
                                <div className="pl-4 border-l-2 border-gray-100 space-y-2">
                                    <Toggle label="Show Model Name" checked={config.showModel} onChange={(v) => setConfig({ ...config, showModel: v })} />
                                    <Toggle label="Show Logo" checked={config.showLogo} onChange={(v) => setConfig({ ...config, showLogo: v })} />
                                </div>
                                <Toggle label="Show Serial No (S/N)" checked={config.showSN} onChange={(v) => setConfig({ ...config, showSN: v })} />
                                <Toggle label="Show Part No (P/N)" checked={config.showPN} onChange={(v) => setConfig({ ...config, showPN: v })} />
                                <Toggle label="Show Mfg Date" checked={config.showDate} onChange={(v) => setConfig({ ...config, showDate: v })} />
                                <Toggle label="Show MRP Price" checked={config.showMRP} onChange={(v) => setConfig({ ...config, showMRP: v })} />
                                <Toggle label="Show Address Footer" checked={config.showFooter} onChange={(v) => setConfig({ ...config, showFooter: v })} />
                                {config.showFooter && (
                                    <div className="pl-4 border-l-2 border-gray-100">
                                        <Toggle label="Show Compliance Icons" checked={config.showCompliance} onChange={(v) => setConfig({ ...config, showCompliance: v })} />
                                    </div>
                                )}
                            </div>
                        )}

                        {/* STYLE TAB */}
                        {activeTab === 'style' && (
                            <div className="space-y-6 fade-in">
                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-gray-700 uppercase tracking-wide">Typography</label>
                                    <div>
                                        <div className="flex justify-between mb-1">
                                            <label className="text-xs text-gray-500">Font Size Scale</label>
                                            <span className="text-xs font-bold text-violet-600">{config.fontSizeScale}x</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.5"
                                            max="2"
                                            step="0.1"
                                            value={config.fontSizeScale}
                                            onChange={(e) => setConfig({ ...config, fontSizeScale: Number(e.target.value) })}
                                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-gray-700 uppercase tracking-wide">Barcode</label>
                                    <div>
                                        <div className="flex justify-between mb-1">
                                            <label className="text-xs text-gray-500">Height (px)</label>
                                            <span className="text-xs font-bold text-violet-600">{config.barcodeHeight}px</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="20"
                                            max="80"
                                            step="5"
                                            value={config.barcodeHeight}
                                            onChange={(e) => setConfig({ ...config, barcodeHeight: Number(e.target.value) })}
                                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <button
                            onClick={handleReset}
                            className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors mt-4"
                        >
                            <RotateCcw size={14} /> Reset Configuration
                        </button>
                    </div>

                    <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex flex-col gap-3">
                        <button
                            onClick={handlePrint}
                            className="flex items-center justify-center gap-2 w-full py-3 bg-black hover:bg-gray-800 text-white font-bold rounded-xl shadow-lg transition-all transform hover:scale-[1.02]"
                        >
                            <Printer size={20} />
                            Print Label
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LabelPreviewModal;
