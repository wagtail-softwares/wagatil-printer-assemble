import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
    ArrowLeft, Printer, CheckSquare, Wrench, HardDrive, 
    CheckCircle2, Clock, Save, FileText, UserCheck, ShieldCheck, 
    AlertCircle, Phone, MapPin, Mail, QrCode, RotateCcw 
} from 'lucide-react';
import { getApiUrl, printLabel, triggerBrowserPrint } from '../../utils/printService';

export default function ServiceTicketDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [ticket, setTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('inspection'); // 'inspection', 'spareParts', 'testing', 'statusHistory', 'delivery'
    const [showLabelModal, setShowLabelModal] = useState(false);

    const [engineers, setEngineers] = useState([]);
    const [inventoryParts, setInventoryParts] = useState([]);
    const [saving, setSaving] = useState(false);

    // Editable state forms
    const [assignedEngineer, setAssignedEngineer] = useState('');
    const [status, setStatus] = useState('');
    const [statusNotes, setStatusNotes] = useState('');
    const [actualProblem, setActualProblem] = useState('');
    const [diagnosticIssues, setDiagnosticIssues] = useState([]);
    const [sparePartsUsed, setSparePartsUsed] = useState([]);
    const [testingChecklist, setTestingChecklist] = useState({
        printTest: false,
        barcodeTest: false,
        usbTest: false,
        lanTest: false,
        bluetoothTest: false,
        sensorCalibration: false,
        ribbonCalibration: false,
        labelCalibration: false,
        firmwareUpdated: false
    });

    const [deliveryForm, setDeliveryForm] = useState({
        deliveryDate: new Date().toISOString().split('T')[0],
        deliveryPerson: '',
        paymentStatus: 'Pending',
        warrantyAfterService: '30 Days'
    });

    // Spare Part Selector
    const [selectedSparePart, setSelectedSparePart] = useState('');
    const [sparePartQty, setSparePartQty] = useState(1);

    const diagnosticOptions = [
        'PCB Issue',
        'Print Head Issue',
        'Main Board',
        'Sensor',
        'Motor',
        'Cutter',
        'Power Supply',
        'USB Problem',
        'LAN Problem',
        'Bluetooth Problem',
        'Firmware Issue',
        'Software Issue',
        'Cleaning Required',
        'Spare Parts Required'
    ];

    const fetchTicketDetails = async () => {
        setLoading(true);
        try {
            const [resTicket, resEng, resParts] = await Promise.all([
                fetch(`${getApiUrl()}/service/tickets/${id}`),
                fetch(`${getApiUrl()}/service/engineers`),
                fetch(`${getApiUrl()}/service/spare-parts`)
            ]);

            if (resTicket.ok) {
                const data = await resTicket.json();
                setTicket(data);
                setAssignedEngineer(data.assignedEngineer || '');
                setStatus(data.status || 'Received');
                setActualProblem(data.actualProblem || '');
                
                try {
                    setDiagnosticIssues(typeof data.diagnosticIssues === 'string' ? JSON.parse(data.diagnosticIssues || '[]') : (data.diagnosticIssues || []));
                } catch (e) { setDiagnosticIssues([]); }

                try {
                    setSparePartsUsed(typeof data.spareParts === 'string' ? JSON.parse(data.spareParts || '[]') : (data.spareParts || []));
                } catch (e) { setSparePartsUsed([]); }

                try {
                    const parsedChecklist = typeof data.testingChecklist === 'string' ? JSON.parse(data.testingChecklist || '{}') : (data.testingChecklist || {});
                    setTestingChecklist(prev => ({ ...prev, ...parsedChecklist }));
                } catch (e) {}

                setDeliveryForm({
                    deliveryDate: data.deliveryDate ? data.deliveryDate.split('T')[0] : new Date().toISOString().split('T')[0],
                    deliveryPerson: data.deliveryPerson || '',
                    paymentStatus: data.paymentStatus || 'Pending',
                    warrantyAfterService: data.warrantyAfterService || '30 Days'
                });
            }

            if (resEng.ok) setEngineers(await resEng.json());
            if (resParts.ok) setInventoryParts(await resParts.json());

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTicketDetails();
    }, [id]);

    const toggleDiagnostic = (diag) => {
        setDiagnosticIssues(prev => 
            prev.includes(diag) ? prev.filter(d => d !== diag) : [...prev, diag]
        );
    };

    const toggleTesting = (key) => {
        setTestingChecklist(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Add Spare Part and deduct stock
    const handleAddSparePart = async () => {
        if (!selectedSparePart) return;
        const part = inventoryParts.find(p => p.partNo === selectedSparePart);
        if (!part) return;

        const newItem = {
            partNo: part.partNo,
            partName: part.partName,
            qty: Number(sparePartQty) || 1,
            unitCost: part.unitCost,
            totalCost: (part.unitCost || 0) * (Number(sparePartQty) || 1)
        };

        const updatedParts = [...sparePartsUsed, newItem];
        setSparePartsUsed(updatedParts);

        // Deduct stock from inventory
        try {
            await fetch(`${getApiUrl()}/service/spare-parts/deduct`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partNo: part.partNo, quantity: sparePartQty })
            });
        } catch (e) { console.error('Failed to deduct stock:', e); }

        setSelectedSparePart('');
        setSparePartQty(1);
    };

    const handleRemoveSparePart = (index) => {
        setSparePartsUsed(prev => prev.filter((_, idx) => idx !== index));
    };

    const handleSaveTicket = async () => {
        setSaving(true);
        try {
            const payload = {
                assignedEngineer,
                status,
                actualProblem,
                diagnosticIssues,
                spareParts: sparePartsUsed,
                testingChecklist,
                deliveryDate: deliveryForm.deliveryDate,
                deliveryPerson: deliveryForm.deliveryPerson,
                paymentStatus: deliveryForm.paymentStatus,
                warrantyAfterService: deliveryForm.warrantyAfterService,
                notes: statusNotes || `Updated ticket details (${status})`
            };

            const res = await fetch(`${getApiUrl()}/service/tickets/${ticket.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert('Service ticket updated successfully!');
                fetchTicketDetails();
                setStatusNotes('');
            } else {
                alert('Failed to save ticket details');
            }
        } catch (err) {
            alert(`Error saving ticket: ${err.message}`);
        } finally {
            setSaving(false);
        }
    };

    const handlePrintJobCard = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="p-12 text-center text-gray-400 font-medium">
                Loading ticket details...
            </div>
        );
    }

    if (!ticket) {
        return (
            <div className="p-12 text-center space-y-4">
                <p className="text-gray-500 font-bold">Ticket not found.</p>
                <button onClick={() => navigate('/service/tickets')} className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-xl">
                    Back to Tickets
                </button>
            </div>
        );
    }

    const totalSparePartsCost = sparePartsUsed.reduce((sum, item) => sum + (item.totalCost || 0), 0);

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>
            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Manage Service Ticket</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Ticket ID: <span className="text-blue-600 font-mono font-bold">{ticket.ticketId}</span> • Registered on {new Date(ticket.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => navigate('/service/tickets')}
                        className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-full hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 text-gray-500" />
                        <span>Back to List</span>
                    </button>
                    <button
                        onClick={() => setShowLabelModal(true)}
                        className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold px-4 py-2.5 rounded-full hover:bg-indigo-100 shadow-sm transition-all"
                    >
                        <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Print Service Label</span>
                    </button>
                    <button
                        onClick={handleSaveTicket}
                        disabled={saving}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>{saving ? 'Saving...' : 'Save Ticket'}</span>
                    </button>
                </div>
            </div>

            {/* Ticket Header Banner */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-3">
                    <div className="flex items-center gap-3">
                        <span className="text-2xl font-black text-blue-700 font-mono tracking-wider">{ticket.ticketId}</span>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {ticket.status}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            ticket.warranty === 'Yes' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-100 text-gray-600'
                        }`}>
                            {ticket.warranty === 'Yes' ? '✓ Warranty' : 'Out of Warranty'}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs pt-1 text-gray-600">
                        <div><span className="font-bold text-gray-900">Customer:</span> {ticket.customerName} ({ticket.mobileNumber})</div>
                        <div><span className="font-bold text-gray-900">Printer Category:</span> <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">{ticket.printerCategory || 'Thermal Barcode'}</span></div>
                        <div><span className="font-bold text-gray-900">Printer Brand / Model:</span> {ticket.printerBrand} {ticket.printerModel}</div>
                        <div><span className="font-bold text-gray-900">Serial No:</span> <span className="font-mono">{ticket.serialNumber || 'N/A'}</span></div>
                    </div>

                    {/* Accessories Received with Printer Row */}
                    <div className="pt-2 border-t border-gray-100 flex items-center flex-wrap gap-2 text-xs">
                        <span className="font-bold text-gray-900">Accessories Received with Printer:</span>
                        {(() => {
                            let accs = [];
                            try {
                                accs = typeof ticket.accessoriesReceived === 'string' ? JSON.parse(ticket.accessoriesReceived || '[]') : (ticket.accessoriesReceived || []);
                            } catch (e) {
                                accs = ticket.accessoriesReceived ? [ticket.accessoriesReceived] : [];
                            }
                            if (!Array.isArray(accs)) accs = [];
                            return accs.length > 0 ? (
                                accs.map((acc, idx) => (
                                    <span key={idx} className="px-3 py-1 rounded-full text-xs font-bold bg-blue-600 text-white shadow-sm shadow-blue-500/20 flex items-center gap-1.5">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                        <span>{acc}</span>
                                    </span>
                                ))
                            ) : (
                                <span className="text-gray-400 font-medium italic text-[11px]">No accessories logged</span>
                            );
                        })()}
                    </div>
                </div>

                {/* QR Code Container */}
                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-200">
                    <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(ticket.ticketId)}`}
                        alt="Ticket QR Code" 
                        className="w-16 h-16 rounded-lg border border-gray-300"
                    />
                    <div className="text-[10px] text-gray-500 font-mono">
                        <div className="font-bold text-gray-800 text-xs">QR Ticket</div>
                        <div>Scan to view ticket status</div>
                    </div>
                </div>
            </div>

            {/* Management Tabs Bar */}
            <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                {[
                    { id: 'inspection', label: '3. Inspection & Diagnosis', icon: Wrench },
                    { id: 'spareParts', label: '4. Spare Parts Used', icon: HardDrive },
                    { id: 'testing', label: '6. Testing Checklist', icon: CheckSquare },
                    { id: 'statusHistory', label: '5. Status & History Log', icon: Clock },
                    { id: 'delivery', label: '7. Delivery & Invoice', icon: UserCheck }
                ].map(tab => {
                    const IconComp = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            <IconComp className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: Inspection & Diagnosis */}
            {activeTab === 'inspection' && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-gray-900">Inspection & Diagnosis</h2>
                            <p className="text-xs text-gray-500">Identify actual problems and required component repairs</p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <label className="block text-xs font-bold text-gray-700">Actual Problem Notes:</label>
                        <textarea
                            rows="3"
                            placeholder="Detail the root cause found during inspection..."
                            value={actualProblem}
                            onChange={(e) => setActualProblem(e.target.value)}
                            className="w-full p-3 bg-gray-50 rounded-2xl border border-gray-200 text-xs font-medium outline-none focus:border-blue-500 focus:bg-white"
                        />

                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-2">Diagnosed Technical Issues / Required Actions:</label>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                                {diagnosticOptions.map(diag => {
                                    const checked = diagnosticIssues.includes(diag);
                                    return (
                                        <button
                                            type="button"
                                            key={diag}
                                            onClick={() => toggleDiagnostic(diag)}
                                            className={`p-3 rounded-xl font-bold text-xs text-left border flex items-center justify-between transition-all ${
                                                checked
                                                    ? 'bg-blue-50 text-blue-700 border-blue-300 shadow-sm'
                                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                            }`}
                                        >
                                            <span>{diag}</span>
                                            {checked && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: Spare Parts Used */}
            {activeTab === 'spareParts' && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-gray-900">4. Spare Parts Used & Auto Stock Deduction</h2>
                            <p className="text-xs text-gray-500">Track replacement parts used and automatically deduct stock inventory</p>
                        </div>
                    </div>

                    {/* Add Spare Part Selector */}
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 flex flex-col md:flex-row items-end gap-3 text-xs">
                        <div className="flex-1 w-full">
                            <label className="block font-bold text-gray-700 mb-1">Select Spare Part from Inventory:</label>
                            <select
                                value={selectedSparePart}
                                onChange={(e) => setSelectedSparePart(e.target.value)}
                                className="w-full p-2.5 bg-white rounded-xl border border-gray-200 font-bold outline-none"
                            >
                                <option value="">Select Spare Part...</option>
                                {inventoryParts.map(p => (
                                    <option key={p.id} value={p.partNo}>
                                        {p.partName} ({p.partNo}) - Stock: {p.stock}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="w-24">
                            <label className="block font-bold text-gray-700 mb-1">Quantity:</label>
                            <input
                                type="number"
                                min="1"
                                value={sparePartQty}
                                onChange={(e) => setSparePartQty(e.target.value)}
                                className="w-full p-2.5 bg-white rounded-xl border border-gray-200 font-bold text-center outline-none"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={handleAddSparePart}
                            className="px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-md transition-all whitespace-nowrap"
                        >
                            Add & Deduct Stock
                        </button>
                    </div>

                    {/* Spare Parts Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400">
                                    <th className="py-2.5 px-3">Part No</th>
                                    <th className="py-2.5 px-3">Part Name</th>
                                    <th className="py-2.5 px-3 text-center">Qty</th>
                                    <th className="py-2.5 px-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 text-xs font-medium">
                                {sparePartsUsed.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="text-center py-6 text-gray-400">
                                            No spare parts added to this ticket yet.
                                        </td>
                                    </tr>
                                ) : (
                                    sparePartsUsed.map((item, idx) => (
                                        <tr key={idx}>
                                            <td className="py-3 px-3 font-mono font-bold text-blue-700">{item.partNo}</td>
                                            <td className="py-3 px-3 font-bold text-gray-800">{item.partName}</td>
                                            <td className="py-3 px-3 text-center font-bold">{item.qty}</td>
                                            <td className="py-3 px-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveSparePart(idx)}
                                                    className="text-rose-600 hover:text-rose-800 font-bold text-[11px]"
                                                >
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 3: Testing Checklist */}
            {activeTab === 'testing' && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-3">
                        <h2 className="text-base font-bold text-gray-900">6. Quality Testing Checklist (Before Delivery)</h2>
                        <p className="text-xs text-gray-500">Mandatory verification checks required before marking printer ready for customer delivery</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {[
                            { key: 'printTest', label: 'Print Test' },
                            { key: 'barcodeTest', label: 'Barcode Test' },
                            { key: 'usbTest', label: 'USB Port Test' },
                            { key: 'lanTest', label: 'LAN Port Test' },
                            { key: 'bluetoothTest', label: 'Bluetooth Test' },
                            { key: 'sensorCalibration', label: 'Sensor Calibration' },
                            { key: 'ribbonCalibration', label: 'Ribbon Calibration' },
                            { key: 'labelCalibration', label: 'Label Calibration' },
                            { key: 'firmwareUpdated', label: 'Firmware Updated' }
                        ].map((item) => {
                            const isChecked = testingChecklist[item.key];
                            return (
                                <button
                                    type="button"
                                    key={item.key}
                                    onClick={() => toggleTesting(item.key)}
                                    className={`p-4 rounded-2xl font-bold text-xs text-left border flex items-center justify-between transition-all ${
                                        isChecked
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm'
                                            : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                    }`}
                                >
                                    <span>{item.label}</span>
                                    <span className={`text-sm font-bold ${isChecked ? 'text-emerald-600' : 'text-gray-300'}`}>
                                        {isChecked ? '✅ Verified' : '⬜ Pending'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* TAB 4: Status Tracking & History */}
            {activeTab === 'statusHistory' && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-gray-900">5. Status Tracking & Automatic Audit History</h2>
                            <p className="text-xs text-gray-500">Update ticket lifecycle status with automatic timestamped history log</p>
                        </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Update Ticket Status:</label>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    className="w-full p-2.5 bg-white rounded-xl border border-gray-200 font-bold text-blue-700 outline-none"
                                >
                                    {[
                                        'Received',
                                        'Inspection',
                                        'Waiting for Approval',
                                        'Waiting for Spare Parts',
                                        'Repair In Progress',
                                        'Testing',
                                        'Ready',
                                        'Delivered',
                                        'Cancelled'
                                    ].map(st => (
                                        <option key={st} value={st}>{st}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Status Update Notes / Remarks:</label>
                                <input
                                    type="text"
                                    placeholder="Reason for status change..."
                                    value={statusNotes}
                                    onChange={(e) => setStatusNotes(e.target.value)}
                                    className="w-full p-2.5 bg-white rounded-xl border border-gray-200 font-medium outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Timeline History */}
                    <div className="space-y-3 pt-2">
                        <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Status Change Audit History:</h3>
                        <div className="space-y-2 border-l-2 border-blue-200 ml-3 pl-4">
                            {(ticket.history || []).map((h, idx) => (
                                <div key={idx} className="relative bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs">
                                    <div className="w-2.5 h-2.5 bg-blue-600 rounded-full absolute -left-[21px] top-4 border-2 border-white" />
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-blue-700">{h.status}</span>
                                        <span className="text-[10px] font-mono text-gray-400">{new Date(h.timestamp).toLocaleString()}</span>
                                    </div>
                                    <p className="text-gray-600 mt-1">{h.notes || 'No remarks logged'}</p>
                                    <div className="text-[10px] text-gray-400 mt-1">Logged by: {h.updatedBy || 'Operator'}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 5: Delivery & Invoice */}
            {activeTab === 'delivery' && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-3">
                        <h2 className="text-base font-bold text-gray-900">7. Delivery, Warranty & Invoice Generation</h2>
                        <p className="text-xs text-gray-500">Record delivery signatures, payment status and generate final customer receipt</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Delivery Date</label>
                            <input
                                type="date"
                                value={deliveryForm.deliveryDate}
                                onChange={(e) => setDeliveryForm(prev => ({ ...prev, deliveryDate: e.target.value }))}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none"
                            />
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Delivered By (Person)</label>
                            <input
                                type="text"
                                placeholder="Delivery Person Name"
                                value={deliveryForm.deliveryPerson}
                                onChange={(e) => setDeliveryForm(prev => ({ ...prev, deliveryPerson: e.target.value }))}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-medium outline-none"
                            />
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Payment Status</label>
                            <select
                                value={deliveryForm.paymentStatus}
                                onChange={(e) => setDeliveryForm(prev => ({ ...prev, paymentStatus: e.target.value }))}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-emerald-700 outline-none"
                            >
                                <option value="Pending">Pending Payment</option>
                                <option value="Paid">Paid (Cash / UPI / Card)</option>
                                <option value="Warranty (Free)">Warranty (Free Service)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Post-Service Warranty Period</label>
                            <select
                                value={deliveryForm.warrantyAfterService}
                                onChange={(e) => setDeliveryForm(prev => ({ ...prev, warrantyAfterService: e.target.value }))}
                                className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold outline-none"
                            >
                                <option value="30 Days">30 Days Post-Service Warranty</option>
                                <option value="90 Days">90 Days Warranty</option>
                                <option value="No Warranty">No Warranty</option>
                            </select>
                        </div>
                    </div>
                </div>
            )}

            {/* SERVICE PRINTER STICKER LABEL MODAL */}
            {showLabelModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-gray-100 shadow-2xl space-y-5 animate-scale-in">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                                <QrCode className="w-4 h-4" />
                                <h2>Service Printer Sticker Label</h2>
                            </div>
                            <button
                                onClick={() => setShowLabelModal(false)}
                                className="text-gray-400 hover:text-gray-600 font-bold text-lg"
                            >
                                ✕
                            </button>
                        </div>

                        {/* STICKER PREVIEW CONTAINER (Left: Text Data | Right: Large QR Code) */}
                        <div className="flex flex-col items-center justify-center p-4 bg-gray-100 rounded-2xl">
                            <div className="text-[10px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Thermal Label Sticker (50mm × 25mm)</div>
                            <div 
                                id="service-sticker-printable" 
                                className="bg-white border-2 border-black p-1.5 rounded shadow-sm text-black font-sans w-[300px] h-[150px] flex items-center justify-between overflow-hidden leading-tight select-none gap-2"
                            >
                                {/* Left Side: All Text Data */}
                                <div className="flex-1 flex flex-col justify-between h-full overflow-hidden text-black font-bold">
                                    {/* Header */}
                                    <div className="border-b border-black pb-0.5">
                                        <div className="text-[10px] font-black uppercase text-black tracking-tight leading-none">WAGTAIL SERVICE TICKET</div>
                                        <div className="text-[12px] font-mono font-black text-black leading-none mt-0.5">{ticket.ticketId}</div>
                                    </div>

                                    {/* Content Details */}
                                    <div className="text-[9px] space-y-0.5 my-auto leading-tight">
                                        <div className="truncate">
                                            <span className="font-black">Cust: </span>
                                            <span className="font-black">{ticket.customerName} ({ticket.mobileNumber})</span>
                                        </div>
                                        <div className="truncate">
                                            <span className="font-black">Model: </span>
                                            <span className="font-black">{ticket.printerBrand} {ticket.printerModel}</span>
                                        </div>
                                        <div className="truncate">
                                            <span className="font-black">SN: </span>
                                            <span className="font-mono font-black">{ticket.serialNumber || 'N/A'}</span>
                                        </div>
                                        <div className="truncate">
                                            <span className="font-black">Date: </span>
                                            <span className="font-black">{new Date(ticket.receivedDate || ticket.createdAt).toLocaleDateString()}</span>
                                        </div>
                                        <div className="leading-tight break-words">
                                            <span className="font-black">Acc: </span>
                                            <span className="font-black">
                                                {(() => {
                                                    let accs = [];
                                                    try { accs = typeof ticket.accessoriesReceived === 'string' ? JSON.parse(ticket.accessoriesReceived || '[]') : (ticket.accessoriesReceived || []); } catch(e){}
                                                    return Array.isArray(accs) && accs.length > 0 ? accs.join(', ') : 'None';
                                                })()}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Footer Issue */}
                                    <div className="border-t border-black pt-0.5 text-[8.5px] truncate">
                                        <span className="font-black">Issue: </span>
                                        <span className="italic font-black">{ticket.customerComplaint || 'General Repair'}</span>
                                    </div>
                                </div>

                                {/* Right Side: Large QR Code */}
                                <div className="w-[95px] h-full flex flex-col items-center justify-center border-l border-black pl-1.5 shrink-0">
                                    <img 
                                        src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(ticket.ticketId)}`}
                                        alt="Sticker QR"
                                        className="w-[85px] h-[85px] border border-black p-0.5 object-contain"
                                    />
                                    <span className="text-[6.5px] font-mono font-black mt-1 text-center">SCAN QR</span>
                                </div>
                            </div>
                        </div>

                        {/* Modal Actions */}
                        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                            <button
                                onClick={() => setShowLabelModal(false)}
                                className="px-4 py-2 bg-gray-100 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-200 transition-all"
                            >
                                Close
                            </button>
                            <button
                                onClick={async () => {
                                    try {
                                        const success = await printLabel('service label copy.yix', ticket, 1);
                                        if (success) {
                                            alert(`Sticker label (${ticket.ticketId}) sent to Thermal Printer successfully!`);
                                        }
                                    } catch (e) {
                                        console.error('Thermal print error:', e);
                                    }
                                }}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
                                title="Send directly to background connected Thermal Printer"
                            >
                                <Printer className="w-3.5 h-3.5 text-gray-500" />
                                <span>Direct Thermal Print</span>
                            </button>
                            <button
                                onClick={() => triggerBrowserPrint('service-sticker-printable', `Service Sticker - ${ticket.ticketId}`)}
                                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-1.5 transform hover:-translate-y-0.5"
                            >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Open Windows Print Dialog 🖨️</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
