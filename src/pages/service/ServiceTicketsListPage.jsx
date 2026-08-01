import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
    ClipboardList, PlusCircle, Search, Filter, Eye, RefreshCw, ChevronRight, Phone, Printer, QrCode, ScanLine, Trash2 
} from 'lucide-react';
import { getApiUrl } from '../../utils/printService';
import { usePopup } from '../../context/PopupContext';

export default function ServiceTicketsListPage() {
    const navigate = useNavigate();
    const { showAlert, showConfirm } = usePopup();
    const [searchParams, setSearchParams] = useSearchParams();
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState(searchParams.get('search') || '');
    const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'All');
    const [sortBy, setSortBy] = useState('Newest');

    const statuses = [
        'All',
        'Received',
        'Inspection',
        'Waiting for Approval',
        'Waiting for Spare Parts',
        'Repair In Progress',
        'Testing',
        'Ready',
        'Delivered',
        'Cancelled'
    ];

    const fetchTickets = async (isSilent = false) => {
        if (!isSilent) setLoading(true);
        try {
            let url = `${getApiUrl()}/service/tickets?`;
            if (search) url += `search=${encodeURIComponent(search)}&`;
            if (statusFilter && statusFilter !== 'All') url += `status=${encodeURIComponent(statusFilter)}`;

            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                setTickets(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            if (!isSilent) setLoading(false);
        }
    };

    useEffect(() => {
        fetchTickets(false);
        const interval = setInterval(() => {
            fetchTickets(true);
        }, 2000);
        return () => clearInterval(interval);
    }, [search, statusFilter]);

    // Global Hardware Barcode / QR Code Scanner Listener
    useEffect(() => {
        let scanBuffer = '';
        let lastKeyTime = Date.now();

        const handleKeyDown = (e) => {
            const currentTime = Date.now();

            // Hardware barcode scanners type characters rapidly (<80ms interval)
            if (currentTime - lastKeyTime > 80) {
                scanBuffer = '';
            }
            lastKeyTime = currentTime;

            if (e.key === 'Enter') {
                if (scanBuffer.trim()) {
                    const scanned = scanBuffer.trim().toLowerCase();
                    const matched = tickets.find(t => 
                        (t.ticketId && t.ticketId.toLowerCase() === scanned) ||
                        (t.serialNumber && t.serialNumber.toLowerCase() === scanned) ||
                        (String(t.id) === scanned)
                    );

                    if (matched) {
                        navigate(`/service/tickets/${matched.id}`);
                    } else if (scanned.includes('wag-') || scanned.includes('srv-')) {
                        // Direct API lookup for scanned ticket ID
                        fetch(`${getApiUrl()}/service/tickets/${scanned}`)
                            .then(r => r.ok ? r.json() : null)
                            .then(tData => {
                                if (tData && tData.id) navigate(`/service/tickets/${tData.id}`);
                            }).catch(() => {});
                    }
                }
                scanBuffer = '';
            } else if (e.key.length === 1) {
                scanBuffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [tickets, navigate]);

    // Direct Search Input Enter Key Handler
    const handleSearchKeyDown = async (e) => {
        if (e.key === 'Enter' && search.trim()) {
            const query = search.trim().toLowerCase();
            const matched = tickets.find(t => 
                (t.ticketId && t.ticketId.toLowerCase() === query) ||
                (t.serialNumber && t.serialNumber.toLowerCase() === query) ||
                (t.mobileNumber && t.mobileNumber.toLowerCase() === query) ||
                (String(t.id) === query)
            );
            if (matched) {
                navigate(`/service/tickets/${matched.id}`);
            } else {
                try {
                    const res = await fetch(`${getApiUrl()}/service/tickets?search=${encodeURIComponent(query)}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data) && data.length > 0) {
                            navigate(`/service/tickets/${data[0].id}`);
                        }
                    }
                } catch(err){}
            }
        }
    };

    const sortedTickets = [...tickets].sort((a, b) => {
        if (sortBy === 'Newest') {
            return new Date(b.receivedDate || b.createdAt || 0) - new Date(a.receivedDate || a.createdAt || 0);
        }
        if (sortBy === 'Oldest') {
            return new Date(a.receivedDate || a.createdAt || 0) - new Date(b.receivedDate || b.createdAt || 0);
        }
        if (sortBy === 'Customer') {
            return (a.customerName || '').localeCompare(b.customerName || '');
        }
        if (sortBy === 'Status') {
            return (a.status || '').localeCompare(b.status || '');
        }
        if (sortBy === 'TicketID') {
            return (a.ticketId || '').localeCompare(b.ticketId || '');
        }
        return 0;
    });

    const getStatusBadge = (status) => {
        const map = {
            'Received': 'bg-blue-50 text-blue-700 border-blue-200',
            'Inspection': 'bg-amber-50 text-amber-700 border-amber-200',
            'Waiting for Approval': 'bg-orange-50 text-orange-700 border-orange-200',
            'Waiting for Spare Parts': 'bg-pink-50 text-pink-700 border-pink-200',
            'Repair In Progress': 'bg-purple-50 text-purple-700 border-purple-200',
            'Testing': 'bg-indigo-50 text-indigo-700 border-indigo-200',
            'Ready': 'bg-emerald-50 text-emerald-700 border-emerald-200',
            'Delivered': 'bg-gray-100 text-gray-700 border-gray-200',
            'Cancelled': 'bg-rose-50 text-rose-700 border-rose-200'
        };
        return map[status] || 'bg-gray-50 text-gray-700 border-gray-200';
    };

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>
            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Service Tickets</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Track and manage printer repair status lifecycle and customer ticket logs</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchTickets}
                        title="Refresh Tickets"
                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <Link
                        to="/service/new"
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <PlusCircle className="w-3.5 h-3.5" />
                        New Service Ticket
                    </Link>
                </div>
            </div>

            {/* Filter Tabs, Search & Sort */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="flex items-center gap-3 bg-gray-50 px-4 py-2.5 rounded-full border border-gray-200 flex-1 w-full focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                        <Search className="w-4 h-4 text-gray-400 shrink-0" />
                        <input
                            type="text"
                            placeholder="Scan QR / Barcode or search Ticket ID, Serial No, Customer Name..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={handleSearchKeyDown}
                            className="w-full text-xs bg-transparent outline-none font-medium text-gray-800 placeholder-gray-400"
                        />
                        <span className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <ScanLine className="w-3 h-3 text-emerald-600" />
                            <span>Scanner Active</span>
                        </span>
                    </div>

                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-full outline-none shadow-sm cursor-pointer hover:bg-gray-100 transition-all shrink-0"
                    >
                        <option value="Newest">Sort by: Newest First</option>
                        <option value="Oldest">Sort by: Oldest First</option>
                        <option value="TicketID">Sort by: Ticket ID</option>
                        <option value="Customer">Sort by: Customer Name</option>
                        <option value="Status">Sort by: Status</option>
                    </select>
                </div>

                {/* Horizontal Status Filter Scroll */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {statuses.map(st => (
                        <button
                            key={st}
                            onClick={() => setStatusFilter(st)}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                                statusFilter === st
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'bg-gray-100/80 text-gray-600 hover:bg-gray-200/80'
                            }`}
                        >
                            {st}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tickets List Table */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                                <th className="py-3 px-4">Ticket ID</th>
                                <th className="py-3 px-4">Customer Details</th>
                                <th className="py-3 px-4">Printer & Model</th>
                                <th className="py-3 px-4">Serial Number</th>
                                <th className="py-3 px-4">Complaint</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-10 text-gray-400 font-medium">
                                        Loading service tickets...
                                    </td>
                                </tr>
                            ) : sortedTickets.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-10 text-gray-400 font-medium">
                                        No matching service tickets found.
                                    </td>
                                </tr>
                            ) : (
                                sortedTickets.map(t => (
                                    <tr key={t.id} className="hover:bg-blue-50/50 transition-colors">
                                        <td className="py-3 px-4 font-mono font-bold text-blue-700">
                                            {t.ticketId}
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="font-bold text-gray-800">{t.customerName}</div>
                                            <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                                                <Phone className="w-3 h-3 text-gray-400" />
                                                <span>{t.mobileNumber}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 font-medium text-gray-700">
                                            {t.printerBrand} {t.printerModel}
                                        </td>
                                        <td className="py-3 px-4 font-mono text-gray-600">
                                            {t.serialNumber || 'N/A'}
                                        </td>
                                        <td className="py-3 px-4 text-gray-600 max-w-[180px] truncate" title={t.customerComplaint}>
                                            {t.customerComplaint || 'No complaint specified'}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${getStatusBadge(t.status)}`}>
                                                {t.status}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Link
                                                    to={`/service/tickets/${t.id}`}
                                                    className="px-3.5 py-1.5 bg-blue-600 text-white hover:bg-blue-700 font-bold text-[11px] rounded-xl shadow-md transition-all inline-flex items-center gap-1"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>Manage</span>
                                                </Link>
                                                <button
                                                    onClick={async () => {
                                                        const confirmed = await showConfirm({
                                                            title: 'Delete Service Ticket',
                                                            message: `Are you sure you want to delete Ticket ${t.ticketId || t.id}?`,
                                                            type: 'delete'
                                                        });
                                                        if (confirmed) {
                                                            try {
                                                                const res = await fetch(`${getApiUrl()}/service/tickets/${t.id}`, { method: 'DELETE' });
                                                                if (res.ok) {
                                                                    setTickets(prev => prev.filter(item => item.id !== t.id && item.ticketId !== t.ticketId));
                                                                    showAlert({ title: 'Ticket Deleted', message: `Ticket ${t.ticketId || t.id} deleted successfully.`, type: 'delete' });
                                                                }
                                                            } catch (err) {
                                                                console.error('Error deleting ticket:', err);
                                                                showAlert({ title: 'Delete Failed', message: err.message, type: 'error' });
                                                            }
                                                        }
                                                    }}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                                    title="Delete Ticket"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
