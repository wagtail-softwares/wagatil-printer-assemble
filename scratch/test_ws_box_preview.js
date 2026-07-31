import WebSocket from 'ws';

const ws = new WebSocket('ws://127.0.0.1:10606');

ws.on('open', () => {
    console.log('Connected to WagLabelWebPrintService for WAG PRINT BOX PREVIEW...');

    const payload = {
        Command: "PREVIEW",
        PrinterName: "POSTEK C168/300+ (Copy 2)",
        ConnType: "",
        LabelFile: "WAG PRINT BOX.yix",
        PrintRotation: 0,
        Copies: 1,
        ColumnName: [
            "Printer Model", "Printer Serial No", "Part Number", "MRP",
            "Model", "Part No", "Serial No", "Resolution"
        ],
        ValueList: [[
            "CT200", "WT2608100099", "CT310 USL", "₹29600",
            "CT200", "CT310 USL", "WT2608100099", "310 DPI"
        ]]
    };

    console.log('Sending PREVIEW payload for WAG PRINT BOX...');
    ws.send(JSON.stringify(payload));
});

ws.on('message', (msg) => {
    const str = msg.toString();
    console.log('Received response length:', str.length);
    console.log('Response sample:', str.slice(0, 250));
    ws.close();
});

ws.on('error', (err) => {
    console.error('WebSocket Error:', err.message);
});
