import { useEffect, useState } from 'react';
import { BarChart3, HardDrive, Download, RefreshCw } from 'lucide-react';
import { getApiUrl } from '../../utils/printService';

export default function ServiceReportsPage() {
    const [reports, setReports] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchReports = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${getApiUrl()}/service/reports`);
            if (res.ok) {
                setReports(await res.json());
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReports();
    }, []);

    const handlePrintReport = () => {
        window.print();
    };

    return (
        <div className="p-5 md:p-8 max-w-[1440px] mx-auto space-y-7 animate-fade-in" style={{ background: '#f4f6f9', minHeight: '100vh' }}>
            {/* TOP BAR: Title + Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">Service Reports & Analytics</h1>
                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Performance analytics, repair issues, and parts audit logs</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchReports}
                        title="Refresh Reports"
                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={handlePrintReport}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-lg shadow-blue-400/30 transition-all transform hover:-translate-y-0.5"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Report</span>
                    </button>
                </div>
            </div>

            {/* Spare Parts Inventory & Usage Report */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-purple-700 font-bold text-sm border-b border-gray-100 pb-3">
                    <HardDrive className="w-4 h-4" />
                    <h2>Spare Parts Inventory Audit</h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400">
                                <th className="py-2.5 px-3">Part No</th>
                                <th className="py-2.5 px-3">Part Name</th>
                                <th className="py-2.5 px-3 text-center">Current Stock</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-xs font-medium">
                            {loading ? (
                                <tr>
                                    <td colSpan="3" className="text-center py-6 text-gray-400">Loading parts audit...</td>
                                </tr>
                            ) : (reports?.sparePartsSummary || []).length === 0 ? (
                                <tr>
                                    <td colSpan="3" className="text-center py-6 text-gray-400">No spare parts recorded.</td>
                                </tr>
                            ) : (
                                (reports?.sparePartsSummary || []).map((part, idx) => (
                                    <tr key={idx} className="hover:bg-purple-50/50 transition-colors">
                                        <td className="py-3 px-3 font-mono font-bold text-blue-700">{part.partNo}</td>
                                        <td className="py-3 px-3 font-bold text-gray-800">{part.partName}</td>
                                        <td className="py-3 px-3 text-center font-bold">{part.stock} Units</td>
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
