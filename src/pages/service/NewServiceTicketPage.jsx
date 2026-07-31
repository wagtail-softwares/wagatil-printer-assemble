import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    PlusCircle, User, Printer, AlertTriangle, CheckSquare, 
    ArrowLeft, Save, QrCode, Search, CheckCircle2, Plus, FolderPlus, Tag
} from 'lucide-react';
import { getApiUrl, printLabel } from '../../utils/printService';
import { 
    getSavedCategories, addCustomCategory, 
    getSavedBrands, addCustomBrand, 
    getSavedModels, addCustomModel,
    getSavedAccessories, addCustomAccessory
} from '../../utils/printerMetadata';

export default function NewServiceTicketPage() {
    const navigate = useNavigate();
    const [engineers, setEngineers] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [searchSerialLoading, setSearchSerialLoading] = useState(false);
    const [assemblyFoundMsg, setAssemblyFoundMsg] = useState('');

    // Printer Category, Brand, Model, Accessories Lists
    const [categoriesList, setCategoriesList] = useState([]);
    const [brandsList, setBrandsList] = useState([]);
    const [modelsList, setModelsList] = useState([]);
    const [accessoryOptions, setAccessoryOptions] = useState([]);

    // Add Modal State
    const [showAddModal, setShowAddModal] = useState(false);
    const [addType, setAddType] = useState('brand'); // 'category', 'brand', 'model', 'accessory'
    const [newItemName, setNewItemName] = useState('');

    const [form, setForm] = useState({
        customerName: '',
        companyName: '',
        mobileNumber: '',
        email: '',
        address: '',

        printerCategory: 'Thermal Barcode Printer',
        printerBrand: 'WAGTAIL',
        printerModel: 'CT200',
        serialNumber: '',
        warranty: 'Yes',
        purchaseDate: new Date().toISOString().split('T')[0],
        serviceType: 'Walk-in',

        customerComplaint: '',
        physicalCondition: 'Good condition / Normal usage scratches',
        accessoriesReceived: ['Adapter', 'Power Cable'],
        images: [],
        assignedEngineer: ''
    });

    useEffect(() => {
        // Load initial metadata lists
        const cats = getSavedCategories();
        const brs = getSavedBrands();
        const accs = getSavedAccessories();
        setCategoriesList(cats);
        setBrandsList(brs);
        setAccessoryOptions(accs);

        const mods = getSavedModels(form.printerBrand);
        setModelsList(mods);

        // Fetch engineers list for dropdown
        fetch(`${getApiUrl()}/service/engineers`)
            .then(res => res.json())
            .then(data => {
                setEngineers(data);
                if (data.length > 0) {
                    setForm(prev => ({ ...prev, assignedEngineer: data[0].name }));
                }
            })
            .catch(err => console.error(err));
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    // Category change handler
    const handleCategoryChange = (e) => {
        const val = e.target.value;
        if (val === '__ADD_NEW__') {
            setAddType('category');
            setShowAddModal(true);
            return;
        }
        setForm(prev => ({ ...prev, printerCategory: val }));
    };

    // Brand change handler
    const handleBrandChange = (e) => {
        const val = e.target.value;
        if (val === '__ADD_NEW__') {
            setAddType('brand');
            setShowAddModal(true);
            return;
        }
        const mods = getSavedModels(val);
        setModelsList(mods);
        setForm(prev => ({ 
            ...prev, 
            printerBrand: val, 
            printerModel: mods[0] || '' 
        }));
    };

    // Model change handler
    const handleModelChange = (e) => {
        const val = e.target.value;
        if (val === '__ADD_NEW__') {
            setAddType('model');
            setShowAddModal(true);
            return;
        }
        setForm(prev => ({ ...prev, printerModel: val }));
    };

    // Add custom item handler
    const handleAddItem = (e) => {
        e.preventDefault();
        if (!newItemName.trim()) return;

        const cleanName = newItemName.trim();

        if (addType === 'category') {
            const updated = addCustomCategory(cleanName);
            setCategoriesList(updated);
            setForm(prev => ({ ...prev, printerCategory: cleanName }));
        } else if (addType === 'brand') {
            const updated = addCustomBrand(cleanName);
            setBrandsList(updated);
            const mods = getSavedModels(cleanName);
            setModelsList(mods);
            setForm(prev => ({ ...prev, printerBrand: cleanName, printerModel: mods[0] || '' }));
        } else if (addType === 'model') {
            const updated = addCustomModel(form.printerBrand, cleanName);
            setModelsList(updated);
            setForm(prev => ({ ...prev, printerModel: cleanName }));
        } else if (addType === 'accessory') {
            const updated = addCustomAccessory(cleanName);
            setAccessoryOptions(updated);
            setForm(prev => ({
                ...prev,
                accessoriesReceived: [...prev.accessoriesReceived, cleanName]
            }));
        }

        setNewItemName('');
        setShowAddModal(false);
    };

    const toggleAccessory = (acc) => {
        setForm(prev => {
            const list = prev.accessoriesReceived.includes(acc)
                ? prev.accessoriesReceived.filter(item => item !== acc)
                : [...prev.accessoriesReceived, acc];
            return { ...prev, accessoriesReceived: list };
        });
    };

    // Auto lookup Serial Number in Assembly Database
    const handleSerialLookup = async () => {
        if (!form.serialNumber.trim()) return;
        setSearchSerialLoading(true);
        setAssemblyFoundMsg('');
        try {
            const res = await fetch(`${getApiUrl()}/assemblies`);
            if (res.ok) {
                const assemblies = await res.json();
                const found = assemblies.find(a => 
                    (a.printerSerial && a.printerSerial.toLowerCase() === form.serialNumber.trim().toLowerCase()) ||
                    (a.slNo && String(a.slNo) === form.serialNumber.trim())
                );
                if (found) {
                    setForm(prev => ({
                        ...prev,
                        printerModel: found.printerModel || prev.printerModel,
                        warranty: 'Yes'
                    }));
                    setAssemblyFoundMsg(`✓ Serial No found in Assembly DB! Model: ${found.printerModel || 'CT200'}, Assembled By: ${found.assembledBy || 'N/A'}`);
                } else {
                    setAssemblyFoundMsg('ℹ️ Serial No not found in Assembly DB. Proceeding as manual entry.');
                }
            }
        } catch (err) {
            console.error(err);
        } finally {
            setSearchSerialLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.customerName.trim() || !form.mobileNumber.trim()) {
            alert('Please enter Customer Name and Mobile Number.');
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/tickets`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });

            if (res.ok) {
                const newTicket = await res.json();
                const ticketId = newTicket.ticketId || newTicket.id || 'WAG-TICKET';
                const createdData = {
                    ...form,
                    ticketId: ticketId,
                    receivedDate: new Date().toLocaleDateString()
                };

                // Automatic Label Generation & Print using service label copy.yix template
                try {
                    await printLabel('service label copy.yix', createdData, 1);
                } catch (pErr) {
                    console.error('Auto label print error:', pErr);
                }

                if (newTicket && (newTicket.id || newTicket.ticketId)) {
                    alert(`Service Ticket Created Successfully!\nTicket ID: ${ticketId}\nService Label generated & sent to printer!`);
                    navigate(`/service/tickets/${newTicket.id || newTicket.ticketId}`);
                } else {
                    alert('Service Ticket Created Successfully!');
                    navigate('/service/tickets');
                }
            } else {
                const err = await res.json().catch(() => ({ message: 'Server error' }));
                alert(`Failed to create ticket: ${err.message || 'Unknown error'}`);
            }
        } catch (err) {
            alert(`Error creating ticket: ${err.message}`);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>
            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">New Service Ticket</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Register incoming printer repairs, warranty details, and customer complaints</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => navigate('/service/tickets')}
                        className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold px-5 py-2.5 rounded-full hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 text-gray-500" />
                        <span>View All Tickets</span>
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. Customer Details Section */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 text-blue-700 font-bold text-sm border-b border-gray-100 pb-3">
                        <User className="w-4 h-4" />
                        <h2>Customer Details</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Customer Name *</label>
                            <input
                                type="text"
                                name="customerName"
                                required
                                placeholder="Enter Customer Full Name"
                                value={form.customerName}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white transition-all"
                            />
                        </div>
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Company Name</label>
                            <input
                                type="text"
                                name="companyName"
                                placeholder="Enter Company / Shop Name (Optional)"
                                value={form.companyName}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white transition-all"
                            />
                        </div>
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Mobile Number *</label>
                            <input
                                type="tel"
                                name="mobileNumber"
                                required
                                placeholder="Enter 10-digit Mobile Number"
                                value={form.mobileNumber}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white transition-all font-mono"
                            />
                        </div>
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Email Address</label>
                            <input
                                type="email"
                                name="email"
                                placeholder="Enter Email Address (Optional)"
                                value={form.email}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white transition-all"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block font-bold text-gray-700 mb-1">Address</label>
                            <textarea
                                name="address"
                                rows="2"
                                placeholder="Enter Customer Complete Address"
                                value={form.address}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white transition-all"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Printer Details Section */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                        <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                            <Printer className="w-4 h-4" />
                            <h2>Printer Details</h2>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => { setAddType('category'); setShowAddModal(true); }}
                                className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold rounded-full flex items-center gap-1 transition-all"
                            >
                                <Plus className="w-3 h-3 text-indigo-600" />
                                <span>+ Add Category / Brand / Model</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        {/* Printer Category Dropdown */}
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Printer Category</label>
                            <select
                                name="printerCategory"
                                value={form.printerCategory}
                                onChange={handleCategoryChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-indigo-700 outline-none cursor-pointer focus:bg-white transition-all"
                            >
                                {categoriesList.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                                <option value="__ADD_NEW__" className="font-bold text-blue-600">+ Add New Category...</option>
                            </select>
                        </div>

                        {/* Printer Brand Dropdown */}
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Printer Brand</label>
                            <select
                                name="printerBrand"
                                value={form.printerBrand}
                                onChange={handleBrandChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-blue-700 outline-none cursor-pointer focus:bg-white transition-all"
                            >
                                {brandsList.map(brand => (
                                    <option key={brand} value={brand}>{brand}</option>
                                ))}
                                <option value="__ADD_NEW__" className="font-bold text-blue-600">+ Add New Brand...</option>
                            </select>
                        </div>

                        {/* Printer Model Dropdown */}
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Printer Model</label>
                            <select
                                name="printerModel"
                                value={form.printerModel}
                                onChange={handleModelChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-gray-800 outline-none cursor-pointer focus:bg-white transition-all"
                            >
                                {modelsList.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                                <option value="__ADD_NEW__" className="font-bold text-blue-600">+ Add New Model...</option>
                            </select>
                        </div>

                        {/* Serial Number & Search Lookup */}
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Serial Number</label>
                            <div className="flex items-center gap-1.5">
                                <input
                                    type="text"
                                    name="serialNumber"
                                    value={form.serialNumber}
                                    onChange={handleChange}
                                    placeholder="Enter Serial Number"
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-mono font-bold outline-none focus:border-blue-500 focus:bg-white"
                                />
                                <button
                                    type="button"
                                    onClick={handleSerialLookup}
                                    disabled={searchSerialLoading}
                                    className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white rounded-xl border border-blue-200 font-bold transition-all"
                                    title="Lookup in Assembly DB"
                                >
                                    <Search className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {assemblyFoundMsg && (
                            <div className="md:col-span-3 text-[11px] font-bold text-emerald-700 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                                {assemblyFoundMsg}
                            </div>
                        )}

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Warranty Status</label>
                            <select
                                name="warranty"
                                value={form.warranty}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none cursor-pointer"
                            >
                                <option value="Yes">Yes (Under Warranty)</option>
                                <option value="No">No (Out of Warranty)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Purchase Date</label>
                            <input
                                type="date"
                                name="purchaseDate"
                                value={form.purchaseDate}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none"
                            />
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Service Type</label>
                            <select
                                name="serviceType"
                                value={form.serviceType}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none cursor-pointer"
                            >
                                <option value="Walk-in">Walk-in (Customer Brought)</option>
                                <option value="Courier">Courier / Parcel</option>
                                <option value="Dealer">Dealer Return</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* 3. Problem Details & Accessories */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 text-violet-700 font-bold text-sm border-b border-gray-100 pb-3">
                        <AlertTriangle className="w-4 h-4" />
                        <h2>Problem Details & Accessories Received</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Customer Complaint / Issue Reported *</label>
                            <textarea
                                name="customerComplaint"
                                rows="3"
                                required
                                placeholder="Describe the printer issue (e.g., Paper jam, Light printout, Red error light blinks, Power not turning on)"
                                value={form.customerComplaint}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white"
                            />
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Physical Condition Remarks</label>
                            <textarea
                                name="physicalCondition"
                                rows="3"
                                placeholder="Condition of cover, roller, platen, cable port..."
                                value={form.physicalCondition}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none focus:border-blue-500 focus:bg-white"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <div className="flex items-center justify-between mb-2">
                                <label className="font-bold text-gray-700">Accessories Received with Printer:</label>
                                <button
                                    type="button"
                                    onClick={() => { setAddType('accessory'); setShowAddModal(true); }}
                                    className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold rounded-full flex items-center gap-1 transition-all"
                                >
                                    <Plus className="w-3 h-3 text-indigo-600" />
                                    <span>+ Add Accessory</span>
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {accessoryOptions.map((acc) => {
                                    const checked = form.accessoriesReceived.includes(acc);
                                    return (
                                        <button
                                            type="button"
                                            key={acc}
                                            onClick={() => toggleAccessory(acc)}
                                            className={`px-3.5 py-1.5 rounded-full font-bold text-xs flex items-center gap-1.5 transition-all ${
                                                checked
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                                    : 'bg-gray-100/90 text-gray-600 hover:bg-gray-200/80'
                                            }`}
                                        >
                                            {checked && <CheckCircle2 className="w-3.5 h-3.5" />}
                                            <span>{acc}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Submit Action Bar */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => navigate('/service/dashboard')}
                        className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-2xl transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white hover:opacity-95 font-bold text-xs rounded-2xl shadow-xl transition-all"
                    >
                        <Save className="w-4 h-4" />
                        <span>{submitting ? 'Creating Ticket...' : 'Save & Generate Ticket'}</span>
                    </button>
                </div>
            </form>

            {/* Quick Modal: Add Custom Category / Brand / Model / Accessory */}
            {showAddModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-fade-in border border-gray-100">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <h3 className="text-sm font-black text-gray-900 capitalize">
                                Add Custom {addType}
                            </h3>
                            <button 
                                onClick={() => setShowAddModal(false)}
                                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleAddItem} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Select What to Add:
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {['category', 'brand', 'model', 'accessory'].map(t => (
                                        <button
                                            type="button"
                                            key={t}
                                            onClick={() => setAddType(t)}
                                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold capitalize transition-all ${
                                                addType === t
                                                    ? 'bg-blue-600 text-white shadow-md'
                                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                            }`}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {addType === 'model' && (
                                <div className="text-xs bg-blue-50 text-blue-700 p-2.5 rounded-xl font-medium">
                                    Adding model for Brand: <span className="font-bold">{form.printerBrand}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    New {addType.toUpperCase()} Name:
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder={`Enter new ${addType} name...`}
                                    value={newItemName}
                                    onChange={(e) => setNewItemName(e.target.value)}
                                    className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 text-xs font-bold outline-none focus:border-blue-500 focus:bg-white"
                                    autoFocus
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                                >
                                    Add &amp; Select
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
