import { getApiUrl } from '../config';
export { getApiUrl };

const getTargetPrinter = async (providedPrinter) => {
    if (providedPrinter && typeof providedPrinter === 'string' && providedPrinter.trim()) {
        return providedPrinter.trim();
    }
    try {
        const settingsRes = await fetch(`${getApiUrl()}/settings`);
        if (settingsRes.ok) {
            const settings = await settingsRes.json();
            const p = settings.printerLabelPrinter || settings.boxLabelPrinter || settings.selectedPrinter;
            if (p) return p;
        }
    } catch (e) {
        console.error('Failed to resolve printer:', e);
    }
    return "POSTEK C168/300+ (Copy 2)";
};

const mapFieldData = (data) => {
    let accessoriesStr = "";
    if (data.accessoriesReceived) {
        if (Array.isArray(data.accessoriesReceived)) {
            accessoriesStr = data.accessoriesReceived.join(", ");
        } else if (typeof data.accessoriesReceived === 'string') {
            try {
                const parsed = JSON.parse(data.accessoriesReceived);
                accessoriesStr = Array.isArray(parsed) ? parsed.join(", ") : data.accessoriesReceived;
            } catch (e) {
                accessoriesStr = data.accessoriesReceived;
            }
        }
    }

    const serial = data.serialNumber || data.printerSerial || "";
    const dateStr = data.receivedDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString() : new Date().toLocaleDateString());

    return {
        // Ticket ID variants
        "Ticket ID": data.ticketId || "",
        "TicketID": data.ticketId || "",
        "Ticket Id": data.ticketId || "",

        // Printer Model variants
        "Printer Model": data.printerModel || "",
        "PrinterModel": data.printerModel || "",
        "Model": data.printerModel || "",
        "Model No": data.printerModel || "",
        "ModelNo": data.printerModel || "",
        "Model Name": data.printerModel || "",
        "ModelName": data.printerModel || "",
        "Printer Brand": data.printerBrand || "",
        "Printer Category": data.printerCategory || "",

        // Part Number variants
        "Part Number": data.partNo || "",
        "PartNumber": data.partNo || "",
        "Part No": data.partNo || "",
        "PartNo": data.partNo || "",

        // Printer Serial variants
        "Printer Serial No": serial,
        "PrinterSerialNo": serial,
        "Printer Serial": serial,
        "PrinterSerial": serial,
        "Serial No": serial,
        "SerialNo": serial,
        "Serial Number": serial,
        "SerialNumber": serial,

        // Date & Customer variants
        "Received Date": dateStr,
        "ReceivedDate": dateStr,
        "Date": dateStr,
        "Customer Name": data.customerName || "",
        "CustomerName": data.customerName || "",
        "Mobile Number": data.mobileNumber || "",
        "MobileNumber": data.mobileNumber || "",
        "Customer Complaint": data.customerComplaint || "",

        // Accessories variants
        "Accessories Received:": accessoriesStr,
        "Accessories Received": accessoriesStr,
        "Accessories": accessoriesStr,

        // Additional fields
        "MRP": data.mrp || "",
        "Resolution": data.resolution || "203 DPI",
        "resolution": (data.resolution || "203 DPI").replace(/\s/g, "").toLowerCase(),
        "ResolutionDPI": data.resolution || "203 DPI",
        "Board Serial": data.boardSerial || "",
        "BoardSerial": data.boardSerial || "",
        "Bluetooth ID": data.bluetoothId || "",
        "BluetoothId": data.bluetoothId || "",

        // Bracket style placeholders
        "{TICKET_ID}": data.ticketId || "",
        "{MODEL}": data.printerModel || "",
        "{PART_NO}": data.partNo || "",
        "{SERIAL_NO}": serial,
        "{MAC_ID}": data.macId || "",
        "{MRP}": data.mrp || "",
    };
};

// Fast Connection for WagLabel Print Service (WebSocket + HTTP Relay Fallback)
const sendWsCommand = async (payload, timeoutMs = 2000) => {
    const tryWs = (url) => {
        return new Promise((resolve) => {
            let finished = false;
            let sent = false;
            let socket = null;

            const timeout = setTimeout(() => {
                if (!finished) {
                    finished = true;
                    if (socket) { try { socket.close(); } catch (e) {} }
                    resolve(sent ? { success: true, data: 'Sent' } : { success: false });
                }
            }, 400);

            try {
                socket = new WebSocket(url);
            } catch (err) {
                resolve({ success: false });
                return;
            }

            socket.onopen = () => {
                if (socket.readyState === 1) {
                    try {
                        socket.send(JSON.stringify(payload));
                        sent = true;
                        setTimeout(() => {
                            if (!finished) {
                                finished = true;
                                clearTimeout(timeout);
                                try { socket.close(); } catch (e) {}
                                resolve({ success: true, data: 'Print command delivered' });
                            }
                        }, 100);
                    } catch (e) {
                        resolve({ success: false });
                    }
                }
            };

            socket.onmessage = () => {
                if (!finished) {
                    finished = true;
                    clearTimeout(timeout);
                    try { socket.close(); } catch (e) {}
                    resolve({ success: true, data: 'Print command executed' });
                }
            };

            socket.onerror = () => {
                if (!finished) {
                    finished = true;
                    clearTimeout(timeout);
                    try { socket.close(); } catch (e) {}
                    resolve(sent ? { success: true, data: 'Sent' } : { success: false });
                }
            };
        });
    };

    // 1. For PRINT commands, ALWAYS prefer local backend HTTP relay (http://localhost:5500/api/print)
    // 1. For PRINT commands, ALWAYS prefer local backend HTTP relay (http://localhost:5500/api/print)
    // This ensures local server syncs fresh R2 template to disk and configures Settings.xml before printing.
    if (payload && payload.Command === 'PRINT') {
        try {
            const httpRes = await fetch('http://localhost:5500/api/print', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (httpRes.ok) {
                const hData = await httpRes.json();
                return { success: !!hData.success, data: hData.message || hData.error };
            }
        } catch (e) {
            console.warn('Local HTTP print relay not reachable, falling back to direct WS:', e.message);
        }
    }

    // 2. Try direct WebSocket connections (only if HTTP relay port 5500 is completely down/unreachable)
    let res = await tryWs('ws://127.0.0.1:10606');
    if (res && res.success) return res;

    res = await tryWs('ws://localhost:10606');
    if (res && res.success) return res;

    return { success: false, error: 'Could not connect to WagLabel Print Service on port 10606 or local port 5500' };
};

export const printLabel = async (templateName, data, copies = 1, printerName = null) => {
    if (!templateName) {
        alert('No template selected for this label type. Please configure it in Master Data.');
        return false;
    }

    // Non-blocking background sync for active template file
    fetch(`http://localhost:5500/api/templates/sync-active?template=${encodeURIComponent(templateName)}`).catch(() => {});

    const defaultPrinter = await getTargetPrinter(printerName);
    const mappedData = mapFieldData(data);
    const fieldNames = Object.keys(mappedData);
    const fieldValues = Object.values(mappedData);

    const payload = {
        Command: "PRINT",
        PrinterName: defaultPrinter,
        ConnType: '',
        LabelFile: templateName,
        PrintRotation: 0,
        PrintSpeed: 2,
        Copies: Math.max(1, parseInt(copies, 10) || 1),
        ColumnName: fieldNames,
        ValueList: [fieldValues]
    };

    console.log(`PRINTING payload:`, payload);
    const result = await sendWsCommand(payload);
    return result.success;
};

export const getPreviewImage = async (templateName, data, printerName = null) => {
    if (!templateName) return null;

    // Non-blocking background sync for active template file
    fetch(`http://localhost:5500/api/templates/sync-active?template=${encodeURIComponent(templateName)}`).catch(() => {});

    // Fast template XML embedded image fetcher (<10ms)
    const fetchTemplateFallback = async () => {
        try {
            const cacheBust = `?t=${Date.now()}`;
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 600);
            const res = await fetch(`${getApiUrl()}/templates/preview-image/${encodeURIComponent(templateName)}${cacheBust}`, { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const json = await res.json();
                if (json.image) return json.image;
            }
        } catch (e) {}
        return null;
    };

    // Fast path 1: Instant XML embedded preview thumbnail (<15ms)
    const fastXmlImage = await fetchTemplateFallback();
    if (fastXmlImage) {
        return fastXmlImage;
    }

    const targetPrinter = (printerName && typeof printerName === 'string') ? printerName.trim() : "";
    const mappedData = mapFieldData(data);
    const fieldNames = Object.keys(mappedData);
    const fieldValues = Object.values(mappedData);

    const payload = {
        Command: "PREVIEW",
        PrinterName: targetPrinter,
        ConnType: '',
        LabelFile: templateName,
        PrintRotation: 0,
        Copies: 1,
        ColumnName: fieldNames,
        ValueList: [fieldValues]
    };

    // Fast path 2: Try local HTTP backend preview relay
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        const httpRes = await fetch('http://localhost:5500/api/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
        }).catch(() => null);
        clearTimeout(timeoutId);
        if (httpRes && httpRes.ok) {
            const hData = await httpRes.json();
            if (hData.success && hData.image) {
                return hData.image.startsWith("data:image/") ? hData.image : `data:image/png;base64,${hData.image}`;
            }
        }
    } catch (e) {}

    // Fast path 3: Direct WebSocket preview call
    try {
        const result = await sendWsCommand(payload, 1500);
        if (result.success && result.data && typeof result.data === 'string' && result.data.length > 100) {
            return result.data.startsWith("data:image/") ? result.data : `data:image/png;base64,${result.data}`;
        }
    } catch (e) {}

    return null;
};

export const triggerBrowserPrint = (elementId, docTitle = 'Print Label') => {
    const el = document.getElementById(elementId);
    if (!el) {
        window.print();
        return;
    }

    const printWindow = window.open('', '_blank', 'width=750,height=550');
    if (!printWindow) {
        window.print();
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>${docTitle}</title>
            <style>
                @page {
                    size: auto;
                    margin: 0;
                }
                body {
                    margin: 0;
                    padding: 20px;
                    font-family: system-ui, -apple-system, sans-serif;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    background: #ffffff;
                }
                * {
                    box-sizing: border-box;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
            </style>
        </head>
        <body>
            ${el.outerHTML}
            <script>
                window.onload = function() {
                    window.focus();
                    window.print();
                    setTimeout(function() { window.close(); }, 500);
                };
            </script>
        </body>
        </html>
    `);
    printWindow.document.close();
};
