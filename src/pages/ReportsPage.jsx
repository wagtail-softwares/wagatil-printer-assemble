import { useState, useRef, useEffect } from 'react';
import { useAssemblyData } from '../hooks/useAssemblyData';
import { usePopup } from '../context/PopupContext';
import { exportToCsv } from '../utils/exportToCsv';
import { Printer, Box, FileText, RefreshCw, Search, Download, Upload, X, Trash2 } from 'lucide-react';
import { printLabel } from '../utils/printService';
import TemplatePreviewModal from '../components/TemplatePreviewModal';
import { getApiUrl } from '../config';

const formatDate = (dateVal) => {
    if (!dateVal) return '-';
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString();
    } catch (e) {
        return '-';
    }
};

const ReportsPage = () => {
    const { assemblies, loading, settings, deleteAssembly, updateAssembly, refreshData } = useAssemblyData();
    const { showAlert, showConfirm } = usePopup();
    const [searchTerm, setSearchTerm] = useState('');
    const [previewModal, setPreviewModal] = useState({ isOpen: false, data: null, template: '', type: '' });
    const [editModal, setEditModal] = useState({ isOpen: false, data: null });
    const fileInputRef = useRef(null);
    const [isImporting, setIsImporting] = useState(false);

    const handleImportClick = () => {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const parseCSV = (text) => {
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length < 2) return [];

        const parseLine = (line) => {
            const result = [];
            let cur = '';
            let inQuotes = false;
            for (let i = 0; i < line.length; i++) {
                const char = line[i];
                if (char === '"') {
                    if (inQuotes && line[i + 1] === '"') {
                        cur += '"';
                        i++;
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (char === ',' && !inQuotes) {
                    result.push(cur.trim());
                    cur = '';
                } else {
                    cur += char;
                }
            }
            result.push(cur.trim());
            return result;
        };

        const mapHeaderKey = (h) => {
            const clean = h.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
            if (clean === 'slno' || clean === 'sno' || clean === 'sl' || clean === 'serialno' || clean === 'id') return 'slNo';
            if (clean === 'printermodel' || clean === 'model') return 'printerModel';
            if (clean === 'partno' || clean === 'partnumber' || clean === 'part') return 'partNo';
            if (clean === 'printerserial' || clean === 'serial' || clean === 'serialnumber') return 'printerSerial';
            if (clean === 'macid' || clean === 'mac') return 'macId';
            if (clean === 'resolution') return 'resolution';
            if (clean === 'boardserial' || clean === 'board') return 'boardSerial';
            if (clean === 'bluetoothid' || clean === 'bluetooth') return 'bluetoothId';
            if (clean === 'mrp') return 'mrp';
            if (clean === 'assembledby' || clean === 'operator' || clean === 'user' || clean === 'author') return 'assembledBy';
            if (clean === 'timestamp' || clean === 'proddate' || clean === 'date' || clean === 'time' || clean === 'createdat') return 'timestamp';
            return h.trim();
        };

        const rawHeaders = parseLine(lines[0]);
        const headers = rawHeaders.map(mapHeaderKey);
        const records = [];

        for (let i = 1; i < lines.length; i++) {
            const values = parseLine(lines[i]);
            if (values.length !== headers.length) continue;

            const record = {};
            headers.forEach((header, index) => {
                record[header] = values[index];
            });
            records.push(record);
        }

        return records;
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        e.target.value = '';
        setIsImporting(true);

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const text = event.target.result;
                const records = parseCSV(text);
                if (records.length === 0) {
                    showAlert({ title: 'Import Warning', message: 'No records found in the CSV file.', type: 'warning' });
                    setIsImporting(false);
                    return;
                }

                // Verify headers look reasonable (at least has printerSerial, printerModel, partNo, or boardSerial)
                const firstRecord = records[0];
                const hasValidFields = Object.keys(firstRecord).some(k => ['printerModel', 'printerSerial', 'partNo', 'boardSerial', 'macId', 'slNo'].includes(k));
                if (!hasValidFields) {
                    showAlert({ title: 'Invalid File Format', message: 'Make sure the headers match the exported report.', type: 'error' });
                    setIsImporting(false);
                    return;
                }

                // Call bulk import endpoint
                const response = await fetch(`${getApiUrl()}/assemblies/bulk`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(records)
                });

                if (response.ok) {
                    const resData = await response.json();
                    showAlert({ title: 'Import Successful', message: resData.message || 'Records imported successfully!', type: 'upload' });
                    if (refreshData) {
                        refreshData();
                    }
                } else {
                    const errData = await response.json().catch(() => ({ message: 'Failed to import' }));
                    showAlert({ title: 'Import Failed', message: errData.message, type: 'error' });
                }
            } catch (err) {
                console.error('Error importing CSV:', err);
                showAlert({ title: 'Import Error', message: err.message, type: 'error' });
            } finally {
                setIsImporting(false);
            }
        };

        reader.onerror = () => {
            showAlert({ title: 'File Error', message: 'Error reading the file.', type: 'error' });
            setIsImporting(false);
        };

        reader.readAsText(file);
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        const targetId = editModal.data?._id || editModal.data?.id;
        if (!targetId) {
            showAlert({ title: 'Update Error', message: 'Cannot update: Missing record ID', type: 'error' });
            return;
        }
        const success = await updateAssembly(targetId, editModal.data);
        if (success) {
            setEditModal({ isOpen: false, data: null });
            showAlert({ title: 'Updated Successfully', message: 'Record updated successfully', type: 'save' });
        } else {
            showAlert({ title: 'Update Failed', message: 'Failed to update record. Check server connection.', type: 'error' });
        }
    };

    const handleDelete = async (id) => {
        const confirmed = await showConfirm({
            title: 'Delete Assembly Record',
            message: 'Are you sure you want to delete this record? This action cannot be undone.',
            type: 'delete',
            confirmText: 'Yes, Delete'
        });
        if (confirmed) {
            const success = await deleteAssembly(id);
            if (success) {
                showAlert({ title: 'Record Deleted', message: 'Record deleted successfully', type: 'delete' });
            }
        }
    };

    useEffect(() => {
        if (refreshData) {
            refreshData(true);
        }
    }, [refreshData]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <RefreshCw className="w-8 h-8 animate-spin mb-4 text-violet-500" />
                <p className="text-lg font-medium">Fetching records from SQLite...</p>
            </div>
        );
    }

    const filteredAssemblies = assemblies.filter((item) => {
        if (!item) return false;
        if (!searchTerm || !searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase().trim();
        return (
            (item.printerSerial && String(item.printerSerial).toLowerCase().includes(term)) ||
            (item.macId && String(item.macId).toLowerCase().includes(term)) ||
            (item.printerModel && String(item.printerModel).toLowerCase().includes(term)) ||
            (item.partNo && String(item.partNo).toLowerCase().includes(term)) ||
            (item.boardSerial && String(item.boardSerial).toLowerCase().includes(term)) ||
            (item.assembledBy && String(item.assembledBy).toLowerCase().includes(term)) ||
            (item.slNo && String(item.slNo).includes(term))
        );
    });

    const handleExport = () => {
        if (filteredAssemblies.length === 0) {
            alert('No data to export');
            return;
        }
        exportToCsv(filteredAssemblies, 'assembly_report.csv');
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Reports</h1>
                    <p className="text-gray-500 mt-1 font-medium">View and Manage assembly records</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                    <div className="relative flex-1 sm:w-80">
                        <input
                            type="text"
                            placeholder="Search records..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-none shadow-sm transition-all"
                        />
                        <Search className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                    </div>
                    <input
                        type="file"
                        accept=".csv"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                    />
                    <button
                        onClick={handleImportClick}
                        disabled={isImporting}
                        className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-100 hover:shadow-xl hover:translate-y-[1px] active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
                    >
                        {isImporting ? (
                            <RefreshCw size={18} className="animate-spin" />
                        ) : (
                            <Upload size={18} />
                        )}
                        Import Excel
                    </button>
                    <button
                        onClick={handleExport}
                        className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-100 hover:shadow-xl hover:translate-y-[-1px] transition-all whitespace-nowrap"
                    >
                        <Download size={18} /> Export to Excel
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50/80 border-b border-gray-100">
                            <tr>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center">S.No</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Printer Model</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Part Number</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Serial Number</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">MAC ID</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center">Res.</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Board Serial</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Prod. Date</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center whitespace-nowrap">Assembled By</th>
                                <th className="px-4 py-4 text-[10px] uppercase font-bold text-gray-500 tracking-wider text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredAssemblies.length > 0 ? (
                                filteredAssemblies.map((item) => (
                                    <tr key={item._id || item.id} className="hover:bg-violet-50/30 transition-colors group">
                                        <td className="px-4 py-4 text-center font-bold text-violet-600 text-xs">#{item.slNo}</td>
                                        <td className="px-4 py-4 text-xs font-semibold text-gray-700 text-center">{item.printerModel}</td>
                                        <td className="px-4 py-4 text-xs font-medium text-gray-900 text-center whitespace-nowrap">{item.partNo || '-'}</td>
                                        <td className="px-4 py-4 font-mono text-[11px] text-gray-600 text-center whitespace-nowrap">{item.printerSerial || '-'}</td>
                                        <td className="px-4 py-4 font-mono text-[11px] text-center whitespace-nowrap">
                                            {item.macId ? <span className="text-indigo-600 font-bold">{item.macId}</span> : <span className="text-red-400 italic">Pending</span>}
                                        </td>
                                        <td className="px-4 py-4 text-center">
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-[9px] font-bold whitespace-nowrap">{item.resolution}</span>
                                        </td>
                                        <td className="px-4 py-4 font-mono text-[11px] text-gray-500 text-center whitespace-nowrap">{item.boardSerial || '-'}</td>
                                        <td className="px-4 py-4 text-xs text-gray-600 text-center whitespace-nowrap">{formatDate(item.timestamp)}</td>
                                        <td className="px-4 py-4 text-xs font-medium text-gray-600 text-center">{item.assembledBy || '-'}</td>
                                        <td className="px-4 py-4">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => setEditModal({ isOpen: true, data: { ...item } })}
                                                    className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-violet-600 hover:text-white transition-all border border-gray-100"
                                                    title="Edit Record"
                                                >
                                                    <FileText size={14} />
                                                </button>
                                                <button
                                                    onClick={() => setPreviewModal({ 
                                                        isOpen: true, 
                                                        data: item, 
                                                        template: settings?.printerTemplate,
                                                        type: 'printer'
                                                    })}
                                                    className="p-2 bg-violet-50 text-violet-600 rounded-lg hover:bg-violet-600 hover:text-white transition-all border border-violet-100"
                                                    title="Print Printer Label"
                                                >
                                                    <Printer size={14} />
                                                </button>
                                                <button
                                                    onClick={() => setPreviewModal({ 
                                                        isOpen: true, 
                                                        data: item, 
                                                        template: settings?.boxTemplate,
                                                        type: 'box'
                                                     })}
                                                    className="p-2 bg-teal-50 text-teal-600 rounded-lg hover:bg-teal-600 hover:text-white transition-all border border-teal-100"
                                                    title="Print Box Label"
                                                >
                                                    <Box size={14} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(item._id || item.id)}
                                                    className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-600 hover:text-white transition-all border border-red-100"
                                                    title="Delete Record"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="10" className="px-4 py-8 text-center text-gray-400">
                                        <div className="flex flex-col items-center">
                                            <FileText size={32} className="mb-2 opacity-50" />
                                            <p>No records found</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Modal */}
            {editModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-brand-fade-in">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h3 className="text-lg font-bold text-gray-900">Edit Assembly Details</h3>
                            <button onClick={() => setEditModal({ isOpen: false, data: null })} className="text-gray-400 hover:text-gray-600">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdate} className="p-6 space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase">Printer Serial</label>
                                <input readOnly value={editModal.data.printerSerial} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-400 cursor-not-allowed" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-violet-600 uppercase">MAC ID</label>
                                <input 
                                    type="text" 
                                    value={editModal.data.macId || ''} 
                                    onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, macId: e.target.value } })}
                                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none" 
                                    placeholder="Enter MAC ID..."
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-violet-600 uppercase">Board Serial</label>
                                <input 
                                    type="text" 
                                    value={editModal.data.boardSerial || ''} 
                                    onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, boardSerial: e.target.value } })}
                                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-violet-500 outline-none" 
                                    placeholder="Enter Board Serial..."
                                />
                            </div>
                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => setEditModal({ isOpen: false, data: null })} className="flex-1 py-2 border border-gray-200 rounded-lg text-gray-600 font-bold hover:bg-gray-50">Cancel</button>
                                <button type="submit" className="flex-1 py-2 bg-violet-600 text-white rounded-lg font-bold shadow-md hover:bg-violet-700">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <TemplatePreviewModal
                isOpen={previewModal.isOpen}
                onClose={() => setPreviewModal({ ...previewModal, isOpen: false })}
                data={previewModal.data}
                labelType={previewModal.type}
                templateName={(previewModal.type === 'printer' ? (settings?.printerTemplate || '') : (settings?.boxTemplate || ''))}
                printerName={(previewModal.type === 'printer' ? settings?.printerLabelPrinter : settings?.boxLabelPrinter) || settings?.selectedPrinter || 'POSTEK C168/300+ (Copy 2)'}
                onTypeChange={(type) => setPreviewModal(prev => ({ 
                    ...prev, 
                    type,
                    template: (type === 'printer' ? (settings?.printerTemplate || '') : (settings?.boxTemplate || ''))
                }))}
                onConfirm={(copies) => {
                    const template = (previewModal.type === 'printer' ? (settings?.printerTemplate || '') : (settings?.boxTemplate || ''));
                    if (!template) {
                        alert(`No ${previewModal.type === 'printer' ? 'Printer' : 'Box'} Label template selected in Master Data. Please upload a template in Master Data first.`);
                        return false;
                    }
                    const printer = (previewModal.type === 'printer' ? settings?.printerLabelPrinter : settings?.boxLabelPrinter) || settings?.selectedPrinter || 'POSTEK C168/300+ (Copy 2)';
                    return printLabel(template, previewModal.data, copies, printer);
                }}
            />
        </div>
    );
};

export default ReportsPage;

