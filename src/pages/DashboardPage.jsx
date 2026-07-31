import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { RefreshCw } from 'lucide-react';
import { useAssemblyData } from '../hooks/useAssemblyData';
import { exportToCsv } from '../utils/exportToCsv';

const DashboardPage = () => {
    const { assemblies, loading } = useAssemblyData();

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <RefreshCw className="w-8 h-8 animate-spin mb-4 text-violet-500" />
                <p className="text-lg font-medium">Loading Dashboard Data...</p>
            </div>
        );
    }

    // Mock data for the chart (in real app, assume aggregation from 'assemblies')
    const chartData = [
        { name: 'Mon', assemblies: 12 },
        { name: 'Tue', assemblies: 19 },
        { name: 'Wed', assemblies: 15 },
        { name: 'Thu', assemblies: 25 },
        { name: 'Fri', assemblies: 22 },
        { name: 'Sat', assemblies: 18 },
        { name: 'Sun', assemblies: 10 },
    ];

    // Calculate dynamic stats
    const totalAssemblies = assemblies.length + 1240; // + offset for demo
    const activeModels = new Set(assemblies.map(a => a.printerModel)).size || 4;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
                <button
                    onClick={() => exportToCsv(assemblies.length ? assemblies : [{ message: 'No data yet' }], 'production_report.csv')}
                    className="px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                >
                    Export to Excel
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-500 text-sm font-medium">Total Assemblies</h3>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{totalAssemblies.toLocaleString()}</p>
                    <p className="text-green-500 text-sm mt-1">+12% from last week</p>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-500 text-sm font-medium">Active Models</h3>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{activeModels}</p>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-500 text-sm font-medium">Efficiency</h3>
                    <p className="text-3xl font-bold text-green-600 mt-2">94%</p>
                </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Weekly Production</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    cursor={{ fill: '#f9fafb' }}
                                />
                                <Bar dataKey="assemblies" fill="url(#colorGradient)" radius={[6, 6, 0, 0]} />
                                <defs>
                                    <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={1} />
                                        <stop offset="100%" stopColor="#c084fc" stopOpacity={0.8} />
                                    </linearGradient>
                                </defs>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Staff Performance</h3>
                    <div className="space-y-6">
                        {['Velmurugan', 'Priya', 'Rahul'].map((name, i) => (
                            <div key={name} className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-sm font-bold text-gray-600">
                                    {name[0]}
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between mb-2">
                                        <span className="text-sm font-medium text-gray-700">{name}</span>
                                        <span className="text-sm text-gray-500">{85 - i * 15} units</span>
                                    </div>
                                    <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                        <div
                                            className="bg-gradient-to-r from-violet-500 to-pink-500 h-2.5 rounded-full"
                                            style={{ width: `${85 - i * 15}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DashboardPage;
