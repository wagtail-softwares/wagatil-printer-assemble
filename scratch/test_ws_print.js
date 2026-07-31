import WebSocket from 'ws';

const ws = new WebSocket('ws://127.0.0.1:10606');

ws.on('open', () => {
    console.log('Connected to WagLabelWebPrintService on port 10606');

    const payload = {
        Command: "PRINT",
        PrinterName: "POSTEK C168/300+ (Copy 2)",
        ConnType: "",
        LabelFile: "WAG PRINT BOX.yix",
        PrintRotation: 0,
        PrintSpeed: 2,
        Copies: 1,
        ColumnName: ["Printer Model", "Part Number", "Printer Serial No", "MRP"],
        ValueList: [["CT200", "CT310 USL", "WT2608100099", "₹29600"]]
    };

    console.log('Sending payload:', JSON.stringify(payload));
    ws.send(JSON.stringify(payload));

    setTimeout(() => {
        ws.close();
        console.log('Done!');
    }, 1000);
});

ws.on('message', (msg) => {
    console.log('Received response from WagLabel:', msg.toString());
});

ws.on('error', (err) => {
    console.error('WebSocket Error:', err.message);
});
