import WebSocket from 'ws';

const ws = new WebSocket('ws://127.0.0.1:10606');

ws.on('open', () => {
    console.log('Connected to WagLabelWebPrintService for PREVIEW...');

    const payload = {
        Command: "PREVIEW",
        PrinterName: "POSTEK C168/300+ (Copy 2)",
        ConnType: "",
        LabelFile: "WAGTAIL PRINTER LABEL.yix",
        PrintRotation: 0,
        Copies: 1,
        ColumnName: ["Resolution", "Serial Number", "Printer Model", "Part Number"],
        ValueList: [["310dpi", "WT2608100099", "CT200", "CT310 USL"]]
    };

    console.log('Sending PREVIEW payload...');
    ws.send(JSON.stringify(payload));
});

ws.on('message', (msg) => {
    const str = msg.toString();
    console.log('Received response length:', str.length);
    console.log('Response sample:', str.slice(0, 200));
    ws.close();
});

ws.on('error', (err) => {
    console.error('WebSocket Error:', err.message);
});
