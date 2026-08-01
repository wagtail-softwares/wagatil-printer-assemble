import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('Unhandled React Error:', error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-center">
                    <div className="w-16 h-16 rounded-3xl bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center mb-4 shadow-sm">
                        <AlertTriangle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mb-2">Something went wrong</h2>
                    <p className="text-sm font-medium text-slate-600 max-w-md mb-6">
                        An error occurred while loading this page: {this.state.error?.message || 'Unexpected application error.'}
                    </p>
                    <button
                        onClick={this.handleReload}
                        className="flex items-center gap-2 px-6 py-2.5 bg-[#45AED6] hover:bg-[#389ec7] text-white font-bold rounded-xl shadow-lg shadow-[#45AED6]/30 transition-all"
                    >
                        <RefreshCw className="w-4 h-4" />
                        <span>Reload Page</span>
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
