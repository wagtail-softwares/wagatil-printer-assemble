import { useState, useEffect, useMemo, useCallback } from 'react';
import { getApiUrl } from '../config';

// Fast fetch with 1.5-second timeout to prevent infinite loading
const fetchWithTimeout = (url, options = {}, timeout = 1500) => {
    return Promise.race([
        fetch(url, options),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Request timed out')), timeout)
        )
    ]);
};

export const useAssemblyData = () => {
    // Helper to read cached JSON from localStorage safely
    const getCachedItem = (key, fallback) => {
        try {
            const saved = localStorage.getItem(key);
            return saved ? JSON.parse(saved) : fallback;
        } catch (e) {
            return fallback;
        }
    };

    // Initialize state instantly from localStorage cache for 0ms startup delay
    const [assemblies, setAssemblies] = useState(() => getCachedItem('CACHE_ASSEMBLIES', []));
    const [nextSlNo, setNextSlNo] = useState(1);

    // Split master data state
    const [printerModels, setPrinterModels] = useState(() => getCachedItem('CACHE_PRINTER_MODELS', []));
    const [partNumbers, setPartNumbers] = useState(() => getCachedItem('CACHE_PART_NUMBERS', []));
    const [resolutions, setResolutions] = useState(() => getCachedItem('CACHE_RESOLUTIONS', []));
    const [settings, setSettingsState] = useState(() => getCachedItem('CACHE_SETTINGS', {
        printerTemplate: '',
        boxTemplate: '',
        templateDir: '',
        printerLabelPrinter: '',
        boxLabelPrinter: '',
        selectedPrinter: '',
        nextSerialStart: 1
    }));

    const setSettings = useCallback((newVal) => {
        setSettingsState(prev => {
            const updated = typeof newVal === 'function' ? newVal(prev) : newVal;
            try { localStorage.setItem('CACHE_SETTINGS', JSON.stringify(updated)); } catch (e) {}
            return updated;
        });
    }, []);

    const [availableTemplates, setAvailableTemplates] = useState(() => getCachedItem('CACHE_TEMPLATES', []));

    const [loading, setLoading] = useState(false);

    const fetchData = useCallback(async (isSilent = false) => {
        try {
            if (isSilent) {
                // Background polling: ONLY refresh assemblies list live
                const assRes = await fetchWithTimeout(`${getApiUrl()}/assemblies`);
                if (assRes.ok) {
                    const assData = await assRes.json();
                    setAssemblies(assData);
                    try { localStorage.setItem('CACHE_ASSEMBLIES', JSON.stringify(assData)); } catch (e) {}
                }
                return;
            }

            if (!localStorage.getItem('CACHE_SETTINGS')) {
                setLoading(true);
            }

            // Full initial fetch
            const [assRes, modelsRes, partsRes, resRes, settingsRes, templatesRes] = await Promise.allSettled([
                fetchWithTimeout(`${getApiUrl()}/assemblies`),
                fetchWithTimeout(`${getApiUrl()}/printer-models`),
                fetchWithTimeout(`${getApiUrl()}/part-numbers`),
                fetchWithTimeout(`${getApiUrl()}/resolutions`),
                fetchWithTimeout(`${getApiUrl()}/settings`),
                fetchWithTimeout(`${getApiUrl()}/templates`)
            ]);

            if (assRes.status === 'fulfilled' && assRes.value.ok) {
                const assData = await assRes.value.json();
                setAssemblies(assData);
                try { localStorage.setItem('CACHE_ASSEMBLIES', JSON.stringify(assData)); } catch (e) {}
            }
            if (modelsRes.status === 'fulfilled' && modelsRes.value.ok) {
                const data = await modelsRes.value.json();
                setPrinterModels(data);
                try { localStorage.setItem('CACHE_PRINTER_MODELS', JSON.stringify(data)); } catch (e) {}
            }
            if (partsRes.status === 'fulfilled' && partsRes.value.ok) {
                const data = await partsRes.value.json();
                setPartNumbers(data);
                try { localStorage.setItem('CACHE_PART_NUMBERS', JSON.stringify(data)); } catch (e) {}
            }
            if (resRes.status === 'fulfilled' && resRes.value.ok) {
                const data = await resRes.value.json();
                setResolutions(data);
                try { localStorage.setItem('CACHE_RESOLUTIONS', JSON.stringify(data)); } catch (e) {}
            }
            if (settingsRes.status === 'fulfilled' && settingsRes.value.ok) {
                const data = await settingsRes.value.json();
                setSettings(data);
            }
            if (templatesRes.status === 'fulfilled' && templatesRes.value.ok) {
                const data = await templatesRes.value.json();
                setAvailableTemplates(data);
                try { localStorage.setItem('CACHE_TEMPLATES', JSON.stringify(data)); } catch (e) {}
            }

        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    }, [setSettings]);

    useEffect(() => {
        fetchData(false);

        // Background polling every 10 seconds to reduce unnecessary network traffic
        const intervalId = setInterval(() => {
            fetchData(true);
        }, 10000);

        return () => clearInterval(intervalId);
    }, [fetchData]);

    const addAssembly = useCallback(async (data) => {
        try {
            const response = await fetch(`${getApiUrl()}/assemblies`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (response.ok) {
                const savedRaw = await response.json();
                const saved = {
                    ...savedRaw,
                    _id: String(savedRaw._id || savedRaw.id || Date.now()),
                    id: savedRaw.id || savedRaw._id
                };
                setAssemblies(prev => {
                    const updated = [saved, ...prev];
                    try { localStorage.setItem('CACHE_ASSEMBLIES', JSON.stringify(updated)); } catch (e) {}
                    return updated;
                });
                setNextSlNo(prev => Math.max(prev + 1, (saved.slNo || 0) + 1));
                return saved;
            }
        } catch (error) {
            console.error('Error adding assembly:', error);
        }
    }, []);

    const updateAssembly = useCallback(async (id, data) => {
        const targetId = id || data?._id || data?.id;
        if (!targetId) {
            console.error('updateAssembly failed: targetId is missing');
            return false;
        }
        try {
            const response = await fetch(`${getApiUrl()}/assemblies/${targetId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (response.ok) {
                const updated = await response.json();
                setAssemblies(prev => prev.map(a => 
                    (a._id === targetId || a.id === targetId || String(a._id) === String(targetId) || String(a.id) === String(targetId)) ? updated : a
                ));
                try {
                    const currentCached = JSON.parse(localStorage.getItem('CACHE_ASSEMBLIES') || '[]');
                    const updatedCached = currentCached.map(a => 
                        (a._id === targetId || a.id === targetId || String(a._id) === String(targetId) || String(a.id) === String(targetId)) ? updated : a
                    );
                    localStorage.setItem('CACHE_ASSEMBLIES', JSON.stringify(updatedCached));
                } catch (e) {}
                return true;
            } else {
                console.error('Update assembly server returned status:', response.status);
            }
        } catch (error) {
            console.error('Error updating assembly:', error);
        }
        return false;
    }, []);

    const deleteAssembly = useCallback(async (id) => {
        try {
            const response = await fetch(`${getApiUrl()}/assemblies/${id}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                setAssemblies(prev => {
                    const filtered = prev.filter(a => String(a._id) !== String(id) && String(a.id) !== String(id));
                    try { localStorage.setItem('CACHE_ASSEMBLIES', JSON.stringify(filtered)); } catch (e) {}
                    return filtered;
                });
                return true;
            }
        } catch (error) {
            console.error('Error deleting assembly:', error);
        }
        return false;
    }, []);

    const getAssembliesToday = useCallback(() => {
        if (!Array.isArray(assemblies)) return [];
        const today = new Date().toDateString();
        return assemblies.filter(a => a && a.timestamp && new Date(a.timestamp).toDateString() === today);
    }, [assemblies]);

    // Master Data Management
    const addMasterItem = useCallback(async (type, item) => {
        console.log(`Adding master item: ${type}, item: ${item}`);
        const endpointMap = {
            'models': 'printer-models',
            'partNumbers': 'part-numbers',
            'resolutions': 'resolutions'
        };
        const endpoint = endpointMap[type];
        if (!endpoint) {
            console.error('Invalid master data type:', type);
            return;
        }

        try {
            const response = await fetch(`${getApiUrl()}/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ item })
            });
            if (response.ok) {
                const updatedList = await response.json();
                console.log(`Successfully added item. Updated list:`, updatedList);
                if (type === 'models') setPrinterModels(updatedList);
                if (type === 'partNumbers') setPartNumbers(updatedList);
                if (type === 'resolutions') setResolutions(updatedList);
            } else {
                const err = await response.json().catch(() => ({ message: 'Unknown error' }));
                console.error(`Failed to add master item: ${response.status}`, err);
                alert(`Error: ${err.message || 'Check server connection'}`);
            }
        } catch (error) {
            console.error('Network error adding master item:', error);
            alert('Network error: Is the server running?');
        }
    }, []);

    const deleteMasterItem = useCallback(async (type, item) => {
        const endpointMap = {
            'models': 'printer-models',
            'partNumbers': 'part-numbers',
            'resolutions': 'resolutions'
        };
        const endpoint = endpointMap[type];
        if (!endpoint) return;


        try {
            const response = await fetch(`${getApiUrl()}/${endpoint}/${encodeURIComponent(item)}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                const updatedList = await response.json();
                if (type === 'models') setPrinterModels(updatedList);
                if (type === 'partNumbers') setPartNumbers(updatedList);
                if (type === 'resolutions') setResolutions(updatedList);
            }
        } catch (error) {
            console.error('Error deleting master item:', error);
        }
    }, []);

    const savePrinterSelection = useCallback(async (printerData) => {
        try {
            const payload = {
                ...(settings || {}),
                ...(typeof printerData === 'string' ? { selectedPrinter: printerData } : printerData)
            };

            // Send settings update to both local server (for Exe print service) and Cloud
            const localRes = await fetch('http://localhost:5500/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).catch(() => null);

            const cloudRes = await fetch('https://wagtail-service.pages.dev/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).catch(() => null);

            let finalRes = localRes || cloudRes;
            if (!finalRes || !finalRes.ok) {
                finalRes = await fetch(`${getApiUrl()}/settings`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            }

            const resText = await finalRes.text();
            let data = {};
            try { data = JSON.parse(resText); } catch (e) {}

            if (finalRes.ok) {
                setSettings(data);
                return true;
            } else {
                console.error('Error saving settings:', resText);
                alert(`Failed to save settings: ${data.message || resText || 'Server error'}`);
            }
        } catch (error) {
            console.error('Error saving printer selection:', error);
            alert(`Network error saving settings: ${error.message || String(error)}`);
        }
        return false;
    }, [settings]);

    const updateSettings = useCallback(async (newSettings) => {
        try {
            await fetch('http://localhost:5500/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings)
            }).catch(() => null);

            await fetch('https://wagtail-service.pages.dev/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings)
            }).catch(() => null);

            const response = await fetch(`${getApiUrl()}/settings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings)
            });
            if (response.ok) {
                const updated = await response.json();
                setSettings(updated);
                return true;
            }
        } catch (error) {
            console.error('Error updating settings:', error);
        }
        return false;
    }, []);

    const selectTemplate = useCallback(async (type, filename) => {
        try {
            const key = type === 'printer' ? 'printerTemplate' : 'boxTemplate';
            setSettings(prev => ({ ...(prev || {}), [key]: filename }));

            const payload = {
                ...(settings || {}),
                [key]: filename
            };

            // Post to local server so Exe print engine updates Settings.xml immediately
            await fetch('http://localhost:5500/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).catch(() => null);

            // Post to cloud endpoint
            await fetch('https://wagtail-service.pages.dev/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).catch(() => null);

            // Trigger active template file sync to local disk
            await fetch(`http://localhost:5500/api/templates/sync-active?template=${encodeURIComponent(filename)}`).catch(() => null);

            return true;
        } catch (error) {
            console.error('Error selecting template:', error);
        }
        return false;
    }, [settings]);

    const uploadTemplate = useCallback(async (type, file) => {
        const formData = new FormData();
        formData.append('template', file);
        formData.append('type', type);

        try {
            // 1. Upload directly to Cloudflare R2 Storage Cloud endpoint first
            let response = await fetch(`https://wagtail-service.pages.dev/api/templates/upload?type=${encodeURIComponent(type)}`, {
                method: 'POST',
                body: formData
            }).catch(() => null);

            const cloudSuccess = response && response.ok;

            // 2. Also upload to local server so template syncs to local disk + DB (for Exe)
            const localFormData = new FormData();
            localFormData.append('template', file);
            localFormData.append('type', type);
            const localResponse = await fetch(`http://localhost:5500/api/templates/upload?type=${encodeURIComponent(type)}`, {
                method: 'POST',
                body: localFormData
            }).catch(() => null);

            const localSuccess = localResponse && localResponse.ok;

            // Use whichever succeeded
            if (!cloudSuccess && !localSuccess) {
                // Both failed - try primary getApiUrl as last resort
                response = await fetch(`${getApiUrl()}/templates/upload?type=${encodeURIComponent(type)}`, {
                    method: 'POST',
                    body: formData
                });
            } else if (!cloudSuccess && localSuccess) {
                response = localResponse;
            }

            const resText = await response.text();
            let data = {};
            try { data = JSON.parse(resText); } catch (e) {}

            if (response.ok) {
                const filename = data.filename || file.name;
                const key = type === 'printer' ? 'printerTemplate' : 'boxTemplate';
                
                if (data.settings) {
                    setSettings(data.settings);
                } else {
                    setSettings(prev => ({ ...(prev || {}), [key]: filename }));
                }

                // Auto-select and auto-save the newly uploaded template immediately
                await selectTemplate(type, filename);

                // Refresh template list & settings with cache-busting timestamp
                const templatesRes = await fetch(`${getApiUrl()}/templates?t=${Date.now()}`);
                if (templatesRes.ok) setAvailableTemplates(await templatesRes.json());
                const settingsRes = await fetch(`${getApiUrl()}/settings?t=${Date.now()}`);
                if (settingsRes.ok) setSettings(await settingsRes.json());

                alert(`Template "${filename}" uploaded and saved automatically as active ${type === 'printer' ? 'Printer' : 'Box'} Label template!`);
                return true;
            } else {
                alert(`Upload failed: ${data.message || data.error || resText || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error uploading template:', error);
            alert(`Network error while uploading template: ${error.message || String(error)}`);
        }
        return false;
    }, [selectTemplate]);

    const deleteTemplate = useCallback(async (filename) => {
        try {
            const response = await fetch(`${getApiUrl()}/templates/${encodeURIComponent(filename)}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                setAvailableTemplates(prev => (prev || []).filter(t => t !== filename && t.toLowerCase() !== filename.toLowerCase()));
                setSettings(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        printerTemplate: (prev.printerTemplate === filename || prev.printerTemplate?.toLowerCase() === filename.toLowerCase()) ? '' : prev.printerTemplate,
                        boxTemplate: (prev.boxTemplate === filename || prev.boxTemplate?.toLowerCase() === filename.toLowerCase()) ? '' : prev.boxTemplate
                    };
                });
                const templatesRes = await fetch(`${getApiUrl()}/templates`);
                if (templatesRes.ok) setAvailableTemplates(await templatesRes.json());
                const settingsRes = await fetch(`${getApiUrl()}/settings`);
                if (settingsRes.ok) setSettings(await settingsRes.json());
                alert(`Template "${filename}" deleted successfully.`);
                return true;
            } else {
                alert(`Failed to delete template "${filename}".`);
            }
        } catch (e) {
            console.error('Error deleting template:', e);
            alert(`Error deleting template: ${e.message || String(e)}`);
        }
        return false;
    }, []);

    const clearAllTemplates = useCallback(async () => {
        try {
            const response = await fetch(`${getApiUrl()}/templates/all`, {
                method: 'DELETE'
            });
            if (response.ok) {
                setAvailableTemplates([]);
                setSettings(prev => prev ? { ...prev, printerTemplate: '', boxTemplate: '' } : prev);
                const settingsRes = await fetch(`${getApiUrl()}/settings`);
                if (settingsRes.ok) setSettings(await settingsRes.json());
                alert('All templates cleared successfully.');
                return true;
            } else {
                alert('Failed to clear templates.');
            }
        } catch (e) {
            console.error('Error clearing templates:', e);
            alert(`Error clearing templates: ${e.message || String(e)}`);
        }
        return false;
    }, []);

    // Memoize mapped arrays for safety and performance
    const safePrinterModels = useMemo(() =>
        Array.isArray(printerModels) ? printerModels.map(m => m?.name || m).filter(Boolean) : []
        , [printerModels]);

    const safePartNumbers = useMemo(() =>
        Array.isArray(partNumbers) ? partNumbers.map(p => p?.name || p).filter(Boolean) : []
        , [partNumbers]);

    const safeResolutions = useMemo(() =>
        Array.isArray(resolutions) ? resolutions.map(r => r?.name || r).filter(Boolean) : []
        , [resolutions]);

    return useMemo(() => {
        const safeAssemblies = Array.isArray(assemblies) ? assemblies : [];

        // Calculate nextSlNo based on both last record AND settings override
        const lastSl = safeAssemblies.length > 0 ? Math.max(...safeAssemblies.map(a => a.slNo || 0)) : 0;
        const calculatedNextSlNo = Math.max(lastSl + 1, settings?.nextSerialStart || 1);

        return {
            assemblies: safeAssemblies,
            nextSlNo: calculatedNextSlNo,
            // Expose separate arrays
            printerModels: safePrinterModels,
            partNumbers: safePartNumbers,
            resolutions: safeResolutions,
            // Combined masterData object for compatibility
            masterData: {
                models: safePrinterModels,
                partNumbers: safePartNumbers,
                resolutions: safeResolutions
            },
            loading,
            addAssembly,
            updateAssembly,
            deleteAssembly,
            getAssembliesToday,
            addMasterItem,
            deleteMasterItem,
            uploadTemplate,
            selectTemplate,
            deleteTemplate,
            clearAllTemplates,
            savePrinterSelection,
            settings,
            updateSettings,
            availableTemplates,
            refreshData: fetchData
        };
    }, [
        assemblies,
        nextSlNo,
        safePrinterModels,
        safePartNumbers,
        safeResolutions,
        loading,
        addAssembly,
        updateAssembly,
        deleteAssembly,
        getAssembliesToday,
        addMasterItem,
        deleteMasterItem,
        uploadTemplate,
        selectTemplate,
        deleteTemplate,
        clearAllTemplates,
        savePrinterSelection,
        settings,
        updateSettings,
        availableTemplates,
        fetchData
    ]);
};
