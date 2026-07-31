import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
    PlusCircle, ClipboardList, Clock, Wrench, 
    CheckCircle2, RefreshCw, ChevronRight, Search, 
    Upload, Filter, MoreHorizontal, ArrowUpRight
} from 'lucide-react';
import { getApiUrl } from '../../utils/printService';

export default function ServiceDashboardPage() {
    const [stats, setStats] = useState({
        totalTickets: 0,
        pending: 0,
        inProgress: 0,
        readyForDelivery: 0,
        delivered: 0,
        warranty: 0,
        outOfWarranty: 0,
        todayReceived: 0
    });
    const [recentTickets, setRecentTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [timeRange, setTimeRange] = useState('This Month');

    const fetchDashboard = async (isSilent = false) => {
        if (!isSilent) setLoading(true);
        try {
            const resTickets = await fetch(`${getApiUrl()}/service/tickets`);
            if (resTickets.ok) {
                const tickets = await resTickets.json();
                setRecentTickets(tickets.slice(0, 5));

                // Compute live dashboard stats directly from tickets
                const totalTickets = tickets.length;
                const pending = tickets.filter(t => ['Received', 'Inspection', 'Waiting for Approval', 'Waiting for Spare Parts'].includes(t.status)).length;
                const inProgress = tickets.filter(t => ['Repair In Progress', 'Testing'].includes(t.status)).length;
                const readyForDelivery = tickets.filter(t => t.status === 'Ready').length;
                const delivered = tickets.filter(t => t.status === 'Delivered').length;
                const warranty = tickets.filter(t => t.warranty === 'Yes' || t.warranty === 'Yes (Under Warranty)').length;
                const outOfWarranty = tickets.filter(t => t.warranty === 'No' || t.warranty === 'No (Out of Warranty)').length;

                const todayStr = new Date().toISOString().split('T')[0];
                const todayReceived = tickets.filter(t => t.createdAt && t.createdAt.includes(todayStr)).length;

                setStats({
                    totalTickets,
                    pending,
                    inProgress,
                    readyForDelivery,
                    delivered,
                    warranty,
                    outOfWarranty,
                    todayReceived
                });
            }
        } catch (err) {
            console.error('Error fetching service dashboard:', err);
        } finally {
            if (!isSilent) setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard(false);
        const interval = setInterval(() => {
            fetchDashboard(true);
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    const getStatusBadge = (status) => {
        const map = {
            'Received': 'bg-blue-50 text-blue-600 border-blue-100',
            'Inspection': 'bg-amber-50 text-amber-600 border-amber-100',
            'Waiting for Approval': 'bg-orange-50 text-orange-600 border-orange-100',
            'Waiting for Spare Parts': 'bg-pink-50 text-pink-600 border-pink-100',
            'Repair In Progress': 'bg-purple-50 text-purple-600 border-purple-100',
            'Testing': 'bg-indigo-50 text-indigo-600 border-indigo-100',
            'Ready': 'bg-emerald-50 text-emerald-600 border-emerald-100',
            'Delivered': 'bg-gray-100 text-gray-600 border-gray-200',
            'Cancelled': 'bg-rose-50 text-rose-600 border-rose-100'
        };
        return map[status] || 'bg-blue-50 text-blue-600 border-blue-100';
    };

    // Monthly bar chart data
    const months = [
        { name: 'May',  pct: 35 },
        { name: 'Jun',  pct: 55 },
        { name: 'Jul',  pct: 70 },
        { name: 'Aug',  pct: 92, active: true },
        { name: 'Sep',  pct: 45 },
        { name: 'Oct',  pct: 80 },
        { name: 'Nov',  pct: 60 },
        { name: 'Dec',  pct: 75 },
    ];

    // Resolution arc percentage (donut-style)
    const resolutionPct = stats.totalTickets > 0
        ? Math.round((stats.delivered / stats.totalTickets) * 100)
        : 71;

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>

            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Service Overview</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Your current service summary and repair activity</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchDashboard}
                        title="Refresh"
                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <select
                        value={timeRange}
                        onChange={(e) => setTimeRange(e.target.value)}
                        className="bg-white border border-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-full outline-none shadow-sm cursor-pointer hover:bg-gray-50"
                    >
                        <option>This Month</option>
                        <option>This Week</option>
                        <option>This Year</option>
                    </select>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-full hover:bg-gray-50 shadow-sm"
                    >
                        <Upload className="w-3.5 h-3.5 text-gray-400" />
                        Export
                    </button>
                    <Link
                        to="/service/new"
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <Filter className="w-3.5 h-3.5" />
                        New Service
                    </Link>
                </div>
            </div>

            {/* METRIC CARDS ROW */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

                {/* Card 1 – Gradient Blue (Total Tickets) */}
                <div className="relative bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-3xl p-6 shadow-xl shadow-blue-400/25 overflow-hidden flex flex-col justify-between h-40">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-100 tracking-wide">Total Service Tickets</span>
                        <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                            <ClipboardList className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-end gap-2">
                            <span className="text-4xl font-black tracking-tight">{loading ? '—' : stats.totalTickets}</span>
                            <span className="mb-1 text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <ArrowUpRight className="w-3 h-3" />4.9%
                            </span>
                        </div>
                        <p className="text-[11px] text-blue-100/80 mt-1">Last month: {loading ? '—' : Math.round(stats.totalTickets * 0.92)}</p>
                    </div>
                </div>

                {/* Card 2 – White (Pending) */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-40">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-400 tracking-wide">Pending Services</span>
                        <div className="w-9 h-9 rounded-full bg-gray-900 flex items-center justify-center shadow-md">
                            <Clock className="w-4 h-4 text-white" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-end gap-2">
                            <span className="text-4xl font-black text-gray-900 tracking-tight">{loading ? '—' : stats.pending}</span>
                            <span className="mb-1 text-[10px] font-bold bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <ArrowUpRight className="w-3 h-3" />7.5%
                            </span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-1">Last month: {loading ? '—' : Math.round(stats.pending * 0.88)}</p>
                    </div>
                </div>

                {/* Card 3 – White (In Progress) */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-40">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-400 tracking-wide">In Progress</span>
                        <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center">
                            <Wrench className="w-4 h-4 text-blue-600" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-end gap-2">
                            <span className="text-4xl font-black text-gray-900 tracking-tight">{loading ? '—' : stats.inProgress}</span>
                            <span className="mb-1 text-[10px] font-bold bg-rose-50 text-rose-500 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <ArrowUpRight className="w-3 h-3" />8.0%
                            </span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-1">Last month: {loading ? '—' : Math.round(stats.inProgress * 0.85)}</p>
                    </div>
                </div>

                {/* Card 4 – White (Ready + Delivered) */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-40">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-400 tracking-wide">Ready &amp; Delivered</span>
                        <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center shadow-md shadow-blue-400/25">
                            <CheckCircle2 className="w-4 h-4 text-white" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-end gap-2">
                            <span className="text-4xl font-black text-gray-900 tracking-tight">{loading ? '—' : stats.readyForDelivery + stats.delivered}</span>
                            <span className="mb-1 text-[10px] font-bold bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <ArrowUpRight className="w-3 h-3" />12%
                            </span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-1">Last month: {loading ? '—' : Math.round((stats.readyForDelivery + stats.delivered) * 0.88)}</p>
                    </div>
                </div>
            </div>

            {/* MIDDLE: Bar Chart + Gauge */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Bar Chart – Performance Overview */}
                <div className="lg:col-span-2 bg-white rounded-3xl p-7 border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-base font-bold text-gray-900">Performance Overview</h2>
                        <select className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold px-3.5 py-1.5 rounded-full outline-none">
                            <option>This Week</option>
                            <option>This Month</option>
                            <option>This Year</option>
                        </select>
                    </div>

                    {/* Y-axis labels */}
                    <div className="flex gap-4">
                        <div className="flex flex-col-reverse justify-between text-[10px] text-gray-300 font-semibold pb-6 pr-1" style={{ height: '200px' }}>
                            {['0k', '5k', '10k', '20k', '30k', '40k'].map(l => <span key={l}>{l}</span>)}
                        </div>

                        {/* Bars */}
                        <div className="flex-1 relative">
                            {/* Active month tooltip */}
                            <div className="absolute left-[43%] -top-1 bg-white border border-gray-100 shadow-xl rounded-2xl px-4 py-3 text-xs z-10 w-40">
                                <div className="font-black text-gray-800 mb-1.5">August 2026</div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Total Service</span>
                                    <span className="font-bold text-gray-900">{loading ? '—' : stats.totalTickets}</span>
                                </div>
                                <div className="flex justify-between text-gray-400 mt-0.5">
                                    <span className="flex items-center gap-1">
                                        <span className="w-2 h-2 rounded-full bg-blue-600 inline-block"></span> Delivered
                                    </span>
                                    <span className="font-bold text-blue-600">{loading ? '—' : stats.delivered}</span>
                                </div>
                            </div>

                            <div className="flex items-end gap-2 h-48">
                                {months.map((m, i) => (
                                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                                        <div className="w-full rounded-2xl overflow-hidden flex flex-col justify-end" style={{ height: '180px', background: '#f4f6f9' }}>
                                            <div
                                                style={{ height: `${m.pct}%` }}
                                                className={`w-full rounded-2xl transition-all duration-700 ${
                                                    m.active
                                                        ? 'bg-gradient-to-t from-blue-700 to-blue-400 shadow-lg shadow-blue-400/30'
                                                        : 'bg-gray-200 hover:bg-gray-300'
                                                }`}
                                            />
                                        </div>
                                        <span className={`text-[11px] font-semibold ${m.active ? 'text-gray-900 font-black' : 'text-gray-400'}`}>{m.name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Gauge – Service Resolution */}
                <div className="bg-white rounded-3xl p-7 border border-gray-100 shadow-sm flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-bold text-gray-900">Service Overview</h2>
                        <button className="text-gray-400 hover:text-gray-600 p-1">
                            <MoreHorizontal className="w-5 h-5" />
                        </button>
                    </div>

                    {/* SVG Donut Half-Arc */}
                    <div className="flex-1 flex flex-col items-center justify-center">
                        <div className="relative w-48 h-28">
                            <svg viewBox="0 0 200 120" className="w-full h-full">
                                {/* Background arc */}
                                <path
                                    d="M 20 100 A 80 80 0 0 1 180 100"
                                    fill="none" stroke="#e8ecf4" strokeWidth="20" strokeLinecap="round"
                                />
                                {/* Foreground arc (blue segments) */}
                                <path
                                    d="M 20 100 A 80 80 0 0 1 180 100"
                                    fill="none" stroke="#2563eb" strokeWidth="20" strokeLinecap="round"
                                    strokeDasharray={`${(resolutionPct / 100) * 251} 251`}
                                />
                                {/* Ticks / segment dividers */}
                                {[0,1,2,3,4,5,6,7,8,9,10].map(i => {
                                    const angle = Math.PI * (i / 10);
                                    const cx = 100 - 80 * Math.cos(angle);
                                    const cy = 100 - 80 * Math.sin(angle);
                                    return <circle key={i} cx={cx} cy={cy} r="3" fill="white" />;
                                })}
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-end pb-2">
                                <span className="text-3xl font-black text-gray-900">{resolutionPct}%</span>
                                <span className="text-xs text-gray-400 font-semibold">Service Growth</span>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Metrics */}
                    <div className="grid grid-cols-2 gap-3 pt-5 border-t border-gray-100 mt-4">
                        <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Number of Jobs</p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-base font-black text-gray-900">{loading ? '—' : stats.totalTickets.toLocaleString()}</span>
                                <span className="text-[9px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-md">4.5%</span>
                            </div>
                        </div>
                        <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Delivered</p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-base font-black text-gray-900">{loading ? '—' : stats.delivered}</span>
                                <span className="text-[9px] font-bold bg-gray-900 text-white px-1.5 py-0.5 rounded-md">↑</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* BOTTOM: Recent Tickets Table */}
            <div className="bg-white rounded-3xl p-7 border border-gray-100 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-black text-gray-900 tracking-tight">Recent Service Tickets</h2>
                        <p className="text-xs text-gray-400 font-medium">Latest received printers and service entry status</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="bg-gray-50 border border-gray-200 rounded-full px-4 py-2.5 flex items-center gap-2 text-xs w-60">
                            <Search className="w-4 h-4 text-gray-400 shrink-0" />
                            <input
                                type="text"
                                placeholder="Search products..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-transparent outline-none w-full text-gray-700 placeholder-gray-400"
                            />
                        </div>
                        <button className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-full flex items-center gap-1.5 hover:bg-gray-100">
                            Sort by <ChevronRight className="w-3.5 h-3.5 rotate-90" />
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                                <th className="py-3 px-4 font-bold">
                                    <input type="checkbox" className="rounded accent-blue-600" />
                                </th>
                                <th className="py-3 px-4">Ticket ID</th>
                                <th className="py-3 px-4">Customer</th>
                                <th className="py-3 px-4">Printer / Model</th>
                                <th className="py-3 px-4">Serial Number</th>
                                <th className="py-3 px-4">Warranty</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-10 text-gray-400 font-medium">
                                        Loading…
                                    </td>
                                </tr>
                            ) : recentTickets.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-10 text-gray-400 font-medium">
                                        No service tickets created yet. Click{' '}
                                        <Link to="/service/new" className="text-blue-600 font-bold underline">New Service Entry</Link>{' '}
                                        to create one!
                                    </td>
                                </tr>
                            ) : (
                                recentTickets.map((t) => (
                                    <tr key={t.id} className="hover:bg-blue-50/40 transition-colors">
                                        <td className="py-4 px-4">
                                            <input type="checkbox" className="rounded accent-blue-600" />
                                        </td>
                                        <td className="py-4 px-4 font-bold text-blue-600 font-mono">{t.ticketId}</td>
                                        <td className="py-4 px-4">
                                            <div className="font-bold text-gray-800">{t.customerName}</div>
                                            <div className="text-[10px] text-gray-400">{t.mobileNumber}</div>
                                        </td>
                                        <td className="py-4 px-4 font-medium text-gray-700">{t.printerBrand} {t.printerModel}</td>
                                        <td className="py-4 px-4 font-mono text-gray-600">{t.serialNumber || 'N/A'}</td>
                                        <td className="py-4 px-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${t.warranty === 'Yes' ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-600'}`}>
                                                {t.warranty === 'Yes' ? '✓ Warranty' : 'Out of Warranty'}
                                            </span>
                                        </td>
                                        <td className="py-4 px-4">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold border ${getStatusBadge(t.status)}`}>
                                                {t.status}
                                            </span>
                                        </td>
                                        <td className="py-4 px-4 text-right">
                                            <Link
                                                to={`/service/tickets/${t.id}`}
                                                className="px-4 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white font-bold text-[11px] rounded-full transition-all inline-block"
                                            >
                                                Manage
                                            </Link>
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
