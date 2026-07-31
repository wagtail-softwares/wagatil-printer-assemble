import { useState, useEffect } from 'react';
import { Play } from 'lucide-react';
import logo from '../assets/logo.png';

const WelcomeSplash = ({ onStart }) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        setIsVisible(true);
    }, []);

    const handleStart = () => {
        setIsVisible(false);
        setTimeout(() => {
            onStart();
        }, 500);
    };

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center bg-gray-950 transition-all duration-700 ease-in-out ${isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
        >
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse delay-700"></div>
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
            </div>

            <div className="relative z-10 text-center px-4">
                {/* Logo / Icon Area */}
                <div className="mb-12 flex justify-center">
                    <div className="relative group">
                        <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-blue-500 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
                        <div className="relative p-8 bg-gray-900 ring-1 ring-gray-800 rounded-full shadow-2xl overflow-hidden">
                            {/* Label Feed Ghosts */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-16 bg-white/20 blur-[1px] rounded-sm animate-label-feed pointer-events-none"></div>
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-16 bg-white/10 blur-[2px] rounded-sm animate-label-feed-delayed pointer-events-none"></div>

                            <img src={logo} alt="Wagatil Logo" className="w-24 h-24 object-contain animate-printer-printing" />
                        </div>
                    </div>
                </div>

                {/* Typography */}
                <div className="space-y-6 mb-16">
                    <h1 className="text-7xl md:text-8xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 drop-shadow-2xl font-nulshock">
                        WAGTAIL
                    </h1>
                    <div className="h-px w-32 bg-gradient-to-r from-transparent via-emerald-500 to-transparent mx-auto"></div>
                    <p className="text-xl md:text-2xl text-emerald-400 font-light tracking-[0.2em] font-nulshock">
                        PRINTER ASSEMBLY
                    </p>
                </div>

                {/* Interaction */}
                <button
                    onClick={handleStart}
                    className="group relative inline-flex items-center gap-3 px-10 py-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-none border-l-4 border-emerald-300 transition-all duration-300 overflow-hidden hover:pr-8"
                >
                    <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></span>

                    <span className="text-lg font-bold tracking-wider uppercase font-nulshock">Initialize System</span>
                    <Play className="w-5 h-5 fill-current" />
                </button>

                <div className="mt-12 flex justify-center gap-8 text-xs text-gray-600 font-mono">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></div>
                        SYSTEM ONLINE
                    </div>
                    <div>V 2.4.0</div>
                    <div>TECG_OS</div>
                </div>
            </div>
        </div>
    );
};

export default WelcomeSplash;
