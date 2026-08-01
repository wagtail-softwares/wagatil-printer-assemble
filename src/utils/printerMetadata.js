import { getApiUrl } from './printService';

// Default Categories, Brands, Models, and Accessories
const DEFAULT_CATEGORIES = [
    'Thermal Barcode Printer',
    'Direct Thermal Printer',
    'Receipt / POS Printer',
    'Inkjet Printer',
    'Laser Printer',
    'Passbook Printer',
    'Industrial Label Printer'
];

const DEFAULT_BRANDS = [
    'WAGTAIL',
    'TVS Electronics',
    'TSC',
    'Zebra',
    'Honeywell',
    'Godex',
    'Epson',
    'Canon',
    'HP',
    'Citizen',
    'Bixolon',
    'Xprinter',
    'Sato'
];

const DEFAULT_MODELS = {
    'WAGTAIL': ['CT200', 'CT310', 'WAG-410', 'WAG-LP200', 'WAG-POS58', 'WAG-80MM'],
    'TVS Electronics': ['LP 46 Lite', 'LP 46 Neo', 'RP 3150', 'RP 3200 Star', 'LP 45'],
    'TSC': ['TTP-244 Pro', 'DA210', 'TE200', 'TA210', 'TTP-345', 'TDP-225'],
    'Zebra': ['ZT230', 'GT800', 'GK420t', 'ZD220', 'ZD230', 'ZT411', 'GC420t'],
    'Honeywell': ['PC42t', 'OT800', 'E-Class Mark III', 'PX4i'],
    'Godex': ['G500', 'RT700', 'EZ120', 'G300'],
    'Epson': ['L3210', 'L3150', 'TM-T82III', 'LQ-310', 'L805'],
    'Canon': ['G3010', 'G2010', 'LBP2900B', 'MF3010'],
    'HP': ['LaserJet Pro M126a', 'DeskJet 2331', 'Neverstop 1000a', 'Laser 108w'],
    'Citizen': ['CL-S621', 'CT-S310II', 'CL-E321'],
    'Bixolon': ['SRP-330II', 'SLP-TX400', 'SRP-E300'],
    'Xprinter': ['XP-420B', 'XP-365B', 'XP-58IIH', 'XP-N160I'],
    'Sato': ['CG408', 'WS408', 'CL4NX Plus']
};

const DEFAULT_ACCESSORIES = [
    'Adapter',
    'USB Cable',
    'Power Cable',
    'CD',
    'Label Roll',
    'Ribbon',
    'Others'
];

const syncMetadataToCloud = async (metaType, brandKey, itemValue) => {
    try {
        await fetch(`${getApiUrl()}/metadata`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ metaType, brandKey, itemValue })
        });
    } catch (e) {
        console.error('Error syncing metadata to cloud API:', e);
    }
};

// Initial sync fetch from server/cloud database
export const syncCloudMetadata = async () => {
    try {
        const res = await fetch(`${getApiUrl()}/metadata`);
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                data.forEach(row => {
                    if (row.metaType === 'category') {
                        addCustomCategory(row.itemValue, false);
                    } else if (row.metaType === 'brand') {
                        addCustomBrand(row.itemValue, false);
                    } else if (row.metaType === 'model') {
                        addCustomModel(row.brandKey, row.itemValue, false);
                    } else if (row.metaType === 'accessory') {
                        addCustomAccessory(row.itemValue, false);
                    }
                });
            }
        }
    } catch (e) {
        console.error('Error fetching metadata from cloud:', e);
    }
};

// Trigger cloud metadata sync on module load
if (typeof window !== 'undefined') {
    setTimeout(syncCloudMetadata, 1000);
}

export const getSavedCategories = () => {
    try {
        const stored = localStorage.getItem('wag_printer_categories');
        if (stored) {
            const custom = JSON.parse(stored);
            return Array.from(new Set([...DEFAULT_CATEGORIES, ...custom]));
        }
    } catch (e) { console.error(e); }
    return DEFAULT_CATEGORIES;
};

export const addCustomCategory = (category, sync = true) => {
    if (!category || !category.trim()) return getSavedCategories();
    const clean = category.trim();
    try {
        const stored = localStorage.getItem('wag_printer_categories');
        const custom = stored ? JSON.parse(stored) : [];
        if (!custom.includes(clean) && !DEFAULT_CATEGORIES.includes(clean)) {
            custom.push(clean);
            localStorage.setItem('wag_printer_categories', JSON.stringify(custom));
        }
    } catch (e) { console.error(e); }
    if (sync) syncMetadataToCloud('category', '', clean);
    return getSavedCategories();
};

export const getSavedBrands = () => {
    try {
        const stored = localStorage.getItem('wag_printer_brands');
        if (stored) {
            const custom = JSON.parse(stored);
            return Array.from(new Set([...DEFAULT_BRANDS, ...custom]));
        }
    } catch (e) { console.error(e); }
    return DEFAULT_BRANDS;
};

export const addCustomBrand = (brand, sync = true) => {
    if (!brand || !brand.trim()) return getSavedBrands();
    const clean = brand.trim();
    try {
        const stored = localStorage.getItem('wag_printer_brands');
        const custom = stored ? JSON.parse(stored) : [];
        if (!custom.includes(clean) && !DEFAULT_BRANDS.includes(clean)) {
            custom.push(clean);
            localStorage.setItem('wag_printer_brands', JSON.stringify(custom));
        }
    } catch (e) { console.error(e); }
    if (sync) syncMetadataToCloud('brand', '', clean);
    return getSavedBrands();
};

export const getSavedModels = (brand) => {
    const brandKey = brand || 'WAGTAIL';
    const defaults = DEFAULT_MODELS[brandKey] || ['CT200', 'Standard Model'];
    try {
        const stored = localStorage.getItem(`wag_printer_models_${brandKey}`);
        if (stored) {
            const custom = JSON.parse(stored);
            return Array.from(new Set([...defaults, ...custom]));
        }
    } catch (e) { console.error(e); }
    return defaults;
};

export const addCustomModel = (brand, model, sync = true) => {
    if (!model || !model.trim()) return getSavedModels(brand);
    const brandKey = brand || 'WAGTAIL';
    const clean = model.trim();
    const defaults = DEFAULT_MODELS[brandKey] || [];
    try {
        const stored = localStorage.getItem(`wag_printer_models_${brandKey}`);
        const custom = stored ? JSON.parse(stored) : [];
        if (!custom.includes(clean) && !defaults.includes(clean)) {
            custom.push(clean);
            localStorage.setItem(`wag_printer_models_${brandKey}`, JSON.stringify(custom));
        }
    } catch (e) { console.error(e); }
    if (sync) syncMetadataToCloud('model', brandKey, clean);
    return getSavedModels(brandKey);
};

export const getSavedAccessories = () => {
    try {
        const stored = localStorage.getItem('wag_printer_accessories');
        if (stored) {
            const custom = JSON.parse(stored);
            return Array.from(new Set([...DEFAULT_ACCESSORIES, ...custom]));
        }
    } catch (e) { console.error(e); }
    return DEFAULT_ACCESSORIES;
};

export const addCustomAccessory = (accessory, sync = true) => {
    if (!accessory || !accessory.trim()) return getSavedAccessories();
    const clean = accessory.trim();
    try {
        const stored = localStorage.getItem('wag_printer_accessories');
        const custom = stored ? JSON.parse(stored) : [];
        if (!custom.includes(clean) && !DEFAULT_ACCESSORIES.includes(clean)) {
            custom.push(clean);
            localStorage.setItem('wag_printer_accessories', JSON.stringify(custom));
        }
    } catch (e) { console.error(e); }
    if (sync) syncMetadataToCloud('accessory', '', clean);
    return getSavedAccessories();
};
