import { useNavigate } from 'react-router-dom';
import { PenTool, Wrench, ArrowRight, Sparkles, Download, Monitor } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import bgImage from '../assets/module-bg.png';

export default function ModuleSelectionPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    return (
        <div className="min-h-screen bg-white text-black flex flex-col justify-between p-6 md:p-12 relative font-sans overflow-hidden">
            {/* Top User Header - Right Side Corner */}
            <header className="flex items-center justify-between z-20 w-full">
                {/* Download Exe Button - Left Header */}
                <a
                    href="https://wagtail-service.pages.dev/api/download/installer"
                    download="Wagtail_Hub_Setup.exe"
                    className="flex items-center gap-2.5 bg-[#45AED6] text-white font-bold px-4 py-2.5 rounded-2xl shadow-md hover:bg-[#358eb0] transition-all text-xs border border-[#45AED6] hover:scale-105 active:scale-95"
                    title="Download Windows Desktop Executable (.exe)"
                >
                    <Download className="w-4 h-4 animate-bounce" />
                    <span>Download Windows App (.exe)</span>
                </a>

                {/* User Profile */}
                <div className="flex items-center gap-3 bg-white shadow-md px-4 py-2 rounded-2xl border border-gray-200 transition-all">
                    <div className="w-8 h-8 rounded-full bg-[#45AED6] text-white flex items-center justify-center font-bold text-sm shadow-sm">
                        {user?.name?.charAt(0) || 'A'}
                    </div>
                    <div className="text-left">
                        <p className="text-xs font-bold leading-tight text-black">{user?.name || 'Admin'}</p>
                        <p className="text-[10px] text-[#45AED6] font-mono">{user?.role || 'admin'}</p>
                    </div>
                </div>
            </header>

            {/* Center Section: 2 Big Clean Module Options */}
            <main className="my-auto py-8 z-10 max-w-4xl mx-auto w-full space-y-8 text-center">
                <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#45AED6]/10 border border-[#45AED6] text-[#45AED6] text-xs font-bold uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5 text-[#45AED6]" />
                        <span>Select Workspace Module</span>
                    </div>
                    <h2 className="text-3xl md:text-5xl font-black tracking-tight text-black">
                        CHOOSE YOUR OPERATION
                    </h2>
                </div>

                {/* 2 MAIN OPTION CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
                    {/* OPTION 1: PRINTER ASSEMBLY */}
                    <div
                        onClick={() => navigate('/assemble')}
                        className="group bg-white hover:bg-[#45AED6] text-black hover:text-white border-2 border-gray-200 hover:border-[#45AED6] rounded-3xl p-10 text-center transition-all duration-300 transform hover:-translate-y-2 cursor-pointer shadow-lg hover:shadow-xl flex flex-col items-center justify-center gap-6"
                    >
                        <div className="w-20 h-20 rounded-3xl bg-[#45AED6]/10 group-hover:bg-white/20 text-[#45AED6] group-hover:text-white flex items-center justify-center transition-colors border border-[#45AED6]/30 group-hover:border-transparent">
                            <PenTool className="w-10 h-10" />
                        </div>

                        <h3 className="text-2xl font-bold tracking-wide">
                            1. PRINTER ASSEMBLY
                        </h3>

                        <div className="w-10 h-10 rounded-full bg-gray-100 group-hover:bg-white/30 text-black group-hover:text-white flex items-center justify-center transition-all group-hover:translate-x-1">
                            <ArrowRight className="w-5 h-5" />
                        </div>
                    </div>

                    {/* OPTION 2: PRINTER SERVICE */}
                    <div
                        onClick={() => navigate('/service/dashboard')}
                        className="group bg-white hover:bg-[#45AED6] text-black hover:text-white border-2 border-gray-200 hover:border-[#45AED6] rounded-3xl p-10 text-center transition-all duration-300 transform hover:-translate-y-2 cursor-pointer shadow-lg hover:shadow-xl flex flex-col items-center justify-center gap-6"
                    >
                        <div className="w-20 h-20 rounded-3xl bg-[#45AED6]/10 group-hover:bg-white/20 text-[#45AED6] group-hover:text-white flex items-center justify-center transition-colors border border-[#45AED6]/30 group-hover:border-transparent">
                            <Wrench className="w-10 h-10" />
                        </div>

                        <h3 className="text-2xl font-bold tracking-wide">
                            2. PRINTER SERVICE
                        </h3>

                        <div className="w-10 h-10 rounded-full bg-gray-100 group-hover:bg-white/30 text-black group-hover:text-white flex items-center justify-center transition-all group-hover:translate-x-1">
                            <ArrowRight className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                {/* DESKTOP APP DOWNLOAD BANNER */}
                <div className="pt-2">
                    <a
                        href="https://wagtail-service.pages.dev/api/download/installer"
                        download="Wagtail_Hub_Setup.exe"
                        className="group inline-flex items-center gap-4 bg-white border-2 border-[#45AED6] hover:bg-[#45AED6] px-6 py-3.5 rounded-2xl shadow-md transition-all hover:scale-[1.02]"
                    >
                        <div className="w-10 h-10 rounded-xl bg-[#45AED6]/10 group-hover:bg-white/20 text-[#45AED6] group-hover:text-white flex items-center justify-center border border-[#45AED6]">
                            <Monitor className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                            <p className="text-sm font-bold text-black group-hover:text-white flex items-center gap-2">
                                <span>Wagtail Hub Windows App (.exe)</span>
                                <span className="px-2 py-0.5 rounded-full bg-[#45AED6]/20 group-hover:bg-white/20 text-[#45AED6] group-hover:text-white text-[10px] uppercase font-mono border border-[#45AED6]">v1.0 Installer</span>
                            </p>
                            <p className="text-xs text-gray-600 group-hover:text-white/90">Click here to download & install offline desktop software for thermal label printing</p>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-[#45AED6] group-hover:bg-white text-white group-hover:text-[#45AED6] flex items-center justify-center ml-2 group-hover:translate-y-0.5 transition-transform">
                            <Download className="w-4 h-4" />
                        </div>
                    </a>
                </div>
            </main>

            {/* Footer */}
            <footer className="z-10 text-center text-xs text-black max-w-6xl mx-auto w-full pt-6 font-medium">
                © {new Date().getFullYear()} Wagtail Enterprise Printer Platform
            </footer>
        </div>
    );
}

