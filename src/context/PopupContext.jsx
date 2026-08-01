import { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, Trash2, UploadCloud, Save, X } from 'lucide-react';

const PopupContext = createContext();

export const PopupProvider = ({ children }) => {
    const [popupState, setPopupState] = useState({
        isOpen: false,
        title: '',
        message: '',
        type: 'info', // 'success', 'error', 'warning', 'info', 'delete', 'upload', 'save'
        mode: 'alert', // 'alert' or 'confirm'
        confirmText: 'OK',
        cancelText: 'Cancel',
        resolveRef: null
    });

    const showAlert = useCallback(({ title, message, type = 'info', confirmText = 'OK' }) => {
        return new Promise((resolve) => {
            setPopupState({
                isOpen: true,
                title: title || (type === 'success' ? 'Success' : type === 'error' ? 'Error' : type === 'upload' ? 'Upload Complete' : type === 'save' ? 'Saved' : 'Notice'),
                message: message || '',
                type,
                mode: 'alert',
                confirmText,
                cancelText: 'Cancel',
                resolveRef: resolve
            });
        });
    }, []);

    const showConfirm = useCallback(({ title = 'Confirm Action', message, type = 'delete', confirmText = 'Delete', cancelText = 'Cancel' }) => {
        return new Promise((resolve) => {
            setPopupState({
                isOpen: true,
                title,
                message: message || '',
                type,
                mode: 'confirm',
                confirmText: type === 'delete' ? 'Yes, Delete' : confirmText,
                cancelText,
                resolveRef: resolve
            });
        });
    }, []);

    const handleClose = useCallback((result) => {
        setPopupState((prev) => {
            if (prev.resolveRef) {
                prev.resolveRef(result);
            }
            return { ...prev, isOpen: false, resolveRef: null };
        });
    }, []);

    return (
        <PopupContext.Provider value={{ showAlert, showConfirm }}>
            {children}
            <AnimatePresence>
                {popupState.isOpen && (
                    <PopupModal state={popupState} onClose={handleClose} />
                )}
            </AnimatePresence>
        </PopupContext.Provider>
    );
};

export const usePopup = () => useContext(PopupContext);

const PopupModal = ({ state, onClose }) => {
    const { title, message, type, mode, confirmText, cancelText } = state;

    const renderIcon = () => {
        switch (type) {
            case 'success':
                return (
                    <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                );
            case 'save':
                return (
                    <div className="w-14 h-14 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10">
                        <Save className="w-8 h-8" />
                    </div>
                );
            case 'upload':
                return (
                    <div className="w-14 h-14 rounded-full bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-lg shadow-indigo-500/10">
                        <UploadCloud className="w-8 h-8" />
                    </div>
                );
            case 'delete':
                return (
                    <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/10">
                        <Trash2 className="w-8 h-8" />
                    </div>
                );
            case 'error':
                return (
                    <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/10">
                        <AlertCircle className="w-8 h-8" />
                    </div>
                );
            case 'warning':
                return (
                    <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/10">
                        <AlertTriangle className="w-8 h-8" />
                    </div>
                );
            default:
                return (
                    <div className="w-14 h-14 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10">
                        <Info className="w-8 h-8" />
                    </div>
                );
        }
    };

    const getConfirmButtonStyle = () => {
        if (type === 'delete' || type === 'error') {
            return 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-lg shadow-rose-600/25 border border-rose-500/40';
        }
        if (type === 'success' || type === 'upload' || type === 'save') {
            return 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/25 border border-emerald-500/40';
        }
        if (type === 'warning') {
            return 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-lg shadow-amber-600/25 border border-amber-500/40';
        }
        return 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg shadow-cyan-600/25 border border-cyan-500/40';
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => onClose(false)}
                className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                className="relative w-full max-w-md bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10"
            >
                {/* Header Glow */}
                <div className={`absolute top-0 left-0 right-0 h-1.5 ${
                    type === 'delete' || type === 'error' ? 'bg-gradient-to-r from-rose-500 via-red-500 to-rose-500' :
                    type === 'success' || type === 'upload' || type === 'save' ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500' :
                    type === 'warning' ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500' :
                    'bg-gradient-to-r from-cyan-500 via-blue-500 to-cyan-500'
                }`} />

                {/* Close Button */}
                <button
                    onClick={() => onClose(false)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="p-6 sm:p-7 flex flex-col items-center text-center">
                    {/* Icon */}
                    <div className="mb-4">
                        {renderIcon()}
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-bold text-slate-100 mb-2">
                        {title}
                    </h3>

                    {/* Message */}
                    {message && (
                        <p className="text-sm text-slate-300 leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap px-2">
                            {message}
                        </p>
                    )}

                    {/* Buttons */}
                    <div className="mt-7 flex items-center justify-center gap-3 w-full">
                        {mode === 'confirm' && (
                            <button
                                type="button"
                                onClick={() => onClose(false)}
                                className="flex-1 px-5 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700/80 text-slate-300 font-semibold text-sm transition-all duration-200"
                            >
                                {cancelText}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => onClose(true)}
                            className={`${mode === 'confirm' ? 'flex-1' : 'w-full max-w-[200px]'} px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 ${getConfirmButtonStyle()}`}
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
