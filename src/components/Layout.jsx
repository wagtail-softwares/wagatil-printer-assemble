import { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, PenTool, Menu, X, FileText, Settings2, LogOut, Users, Shield, Wrench, PlusCircle, ClipboardList, UserCheck, HardDrive, BarChart3, Home } from 'lucide-react';
import { playLogoSound } from '../utils/sound';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.png';
import wagtailLogo from '../assets/wagtail-logo.png';


const SidebarLink = ({ to, icon: Icon, label, onClick }) => {
    const location = useLocation();
    const isActive = location.pathname === to;

    return (
        <Link
            to={to}
            onClick={onClick}
            className={`flex items-center space-x-3 px-4 py-3.5 rounded-2xl transition-all duration-200 group ${isActive
                ? 'bg-[#45AED6] text-white shadow-md font-black'
                : 'text-black hover:bg-[#45AED6]/10 hover:text-[#45AED6] font-bold'
                }`}
        >
            <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-black group-hover:text-[#45AED6]'}`} />
            <span className={`text-[13px] font-bold ${isActive ? 'text-white' : 'text-black group-hover:text-[#45AED6]'}`}>{label}</span>
        </Link>
    );
};

const Layout = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const isServicePath = location.pathname.startsWith('/service');
    const [activeModule, setactiveModule] = useState(isServicePath ? 'service' : 'assembly');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { user, logout } = useAuth();

    useEffect(() => {
        setactiveModule(location.pathname.startsWith('/service') ? 'service' : 'assembly');
    }, [location.pathname]);

    return (
        <div className="flex h-screen bg-white overflow-hidden font-sans text-black">
            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/40 z-40 lg:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-white border-r border-gray-200 lg:shadow-none
        transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
                <div className="h-full flex flex-col p-6">
                    <div className="mb-6 flex items-center justify-center pt-2">
                        <img src={wagtailLogo} alt="Wagtail" className="h-8 w-auto object-contain" />
                    </div>

                    <nav className="space-y-1.5 flex-1 overflow-y-auto pr-1">
                        {activeModule === 'assembly' ? (
                            <>
                                <SidebarLink to="/assemble" icon={PenTool} label="Assemble" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/reports" icon={FileText} label="Assembly Reports" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/config" icon={Settings2} label="Master Data" onClick={() => setIsSidebarOpen(false)} />
                                {user?.role === 'admin' && (
                                    <SidebarLink to="/operators" icon={Users} label="Manage Operators" onClick={() => setIsSidebarOpen(false)} />
                                )}
                            </>
                        ) : (
                            <>
                                <SidebarLink to="/service/dashboard" icon={LayoutDashboard} label="Service Dashboard" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/service/new" icon={PlusCircle} label="New Service Ticket" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/service/tickets" icon={ClipboardList} label="Service Tickets" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/service/spare-parts" icon={HardDrive} label="Spare Parts" onClick={() => setIsSidebarOpen(false)} />
                                <SidebarLink to="/service/reports" icon={BarChart3} label="Service Reports" onClick={() => setIsSidebarOpen(false)} />
                            </>
                        )}
                        <div className="pt-3 mt-2 border-t border-gray-200">
                            <SidebarLink to="/select-module" icon={Home} label="Switch Module" onClick={() => setIsSidebarOpen(false)} />
                        </div>
                    </nav>

                    <div className="pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between px-3 py-2.5 bg-white rounded-2xl border border-gray-200 group">
                            <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 rounded-full bg-[#45AED6] flex items-center justify-center text-white text-xs font-bold shadow-sm">
                                    {user?.name?.charAt(0) || 'A'}
                                </div>
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-1">
                                        <p className="text-xs font-bold text-black leading-tight">{user?.name || 'Admin'}</p>
                                        {user?.role === 'admin' && <Shield size={10} className="text-black fill-black" />}
                                    </div>
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <p className="text-[9px] font-bold text-black leading-none uppercase tracking-wider">{user?.role || 'ADMIN'}</p>
                                        <span className="text-[9px] text-gray-400">•</span>
                                        <p className="text-[9px] font-mono text-[#45AED6] font-bold leading-none">{user?.employeeId || 'admin'}</p>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={logout}
                                className="p-1.5 text-black hover:text-[#45AED6] hover:bg-gray-100 rounded-lg transition-all"
                                title="Logout"
                            >
                                <LogOut size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto relative">
                {/* Mobile Header */}
                <div className="lg:hidden sticky top-0 z-30 bg-white/80 backdrop-blur-md px-6 py-4 flex items-center justify-between border-b border-gray-100">
                    <div className="flex items-center gap-2 cursor-pointer" onClick={playLogoSound}>
                        <span className="text-xl font-black tracking-tighter shimmer-text font-nulshock">
                            WAGTAIL
                        </span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(true)} className="p-2 rounded-lg bg-gray-50 text-gray-600">
                        <Menu size={24} />
                    </button>
                </div>

                <div className="p-6 lg:p-10 max-w-[1600px] mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default Layout;
