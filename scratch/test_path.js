import WebSocket from 'ws';

const testPath = async (labelFile) => {
    return new Promise((resolve) => {
        const socket = new WebSocket('ws://localhost:10606');
        const timeout = setTimeout(() => {
            console.log(`Timeout for: ${labelFile}`);
            if (socket.readyState !== WebSocket.CLOSED) socket.close();
            resolve(null);
        }, 3000);

        socket.on('open', () => {
            console.log(`Socket open, testing LabelFile: ${labelFile}`);
            const payload = {
                Command: "PREVIEW",
                PrinterName: "Wagtail CT-200",
                ConnType: '',
                LabelFile: labelFile,
                PrintRotation: 0,
                Copies: 1,
                ColumnName: ["Printer Model", "Serial No"],
                ValueList: [["Test Model", "WT2608100001"]]
            };
            socket.send(JSON.stringify(payload));
        });

        socket.on('message', (data) => {
            console.log(`Response for [${labelFile}]:`, data.toString().substring(0, 150));
            clearTimeout(timeout);
            socket.close();
            resolve(data.toString());
        });

        socket.on('error', (err) => {
            console.error(`Socket error for [${labelFile}]:`, err.message);
            clearTimeout(timeout);
            resolve(null);
        });
    });
};

async function main() {
    console.log('Testing WebSocket connection to WagLabelWebPrintService...');
    await testPath('wagbox.yix');
    await testPath('Templates/wagbox.yix');
    await testPath('Templates\\wagbox.yix');
    await testPath('50mm x 25mm label.yix');
    await testPath('Templates/50mm x 25mm label.yix');
}

main();
