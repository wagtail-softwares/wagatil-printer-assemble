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
            case 'save':
                return (
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-sm">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                );
            case 'upload':
                return (
                    <div className="w-14 h-14 rounded-2xl bg-[#45AED6]/15 border border-[#45AED6]/30 flex items-center justify-center text-[#45AED6] shadow-sm">
                        <UploadCloud className="w-8 h-8" />
                    </div>
                );
            case 'delete':
                return (
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shadow-sm">
                        <Trash2 className="w-8 h-8" />
                    </div>
                );
            case 'error':
                return (
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shadow-sm">
                        <AlertCircle className="w-8 h-8" />
                    </div>
                );
            case 'warning':
                return (
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shadow-sm">
                        <AlertTriangle className="w-8 h-8" />
                    </div>
                );
            default:
                return (
                    <div className="w-14 h-14 rounded-2xl bg-[#45AED6]/15 border border-[#45AED6]/30 flex items-center justify-center text-[#45AED6] shadow-sm">
                        <Info className="w-8 h-8" />
                    </div>
                );
        }
    };

    const getConfirmButtonStyle = () => {
        if (type === 'delete' || type === 'error') {
            return 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-lg shadow-rose-500/25 border border-rose-500/30';
        }
        if (type === 'success') {
            return 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 border border-emerald-500/30';
        }
        return 'bg-[#45AED6] hover:bg-[#389ec7] text-white shadow-lg shadow-[#45AED6]/30 border border-[#45AED6]/40';
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => onClose(false)}
                className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            />

            {/* Modal Box - App Theme: White & #45AED6 */}
            <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: 15 }}
                transition={{ type: 'spring', damping: 26, stiffness: 360 }}
                className="relative w-full max-w-md bg-white border border-gray-100 rounded-3xl shadow-2xl overflow-hidden z-10"
            >
                {/* Header Accent Bar */}
                <div className={`absolute top-0 left-0 right-0 h-2 ${
                    type === 'delete' || type === 'error' ? 'bg-gradient-to-r from-rose-500 to-red-500' :
                    type === 'warning' ? 'bg-gradient-to-r from-amber-500 to-orange-500' :
                    type === 'success' ? 'bg-gradient-to-r from-emerald-500 to-teal-500' :
                    'bg-gradient-to-r from-[#45AED6] via-sky-400 to-[#45AED6]'
                }`} />

                {/* Close Button */}
                <button
                    onClick={() => onClose(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1.5 rounded-xl hover:bg-gray-100 transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="p-7 sm:p-8 flex flex-col items-center text-center">
                    {/* Icon */}
                    <div className="mb-4">
                        {renderIcon()}
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-black text-gray-900 mb-2 tracking-tight">
                        {title}
                    </h3>

                    {/* Message */}
                    {message && (
                        <p className="text-sm font-medium text-gray-600 leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap px-2">
                            {message}
                        </p>
                    )}

                    {/* Buttons */}
                    <div className="mt-8 flex items-center justify-center gap-3 w-full">
                        {mode === 'confirm' && (
                            <button
                                type="button"
                                onClick={() => onClose(false)}
                                className="flex-1 px-5 py-2.5 rounded-2xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold text-sm transition-all duration-200 shadow-sm"
                            >
                                {cancelText}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => onClose(true)}
                            className={`${mode === 'confirm' ? 'flex-1' : 'w-full max-w-[220px]'} px-5 py-2.5 rounded-2xl font-bold text-sm transition-all duration-200 ${getConfirmButtonStyle()}`}
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
