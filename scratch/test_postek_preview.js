import net from 'net';
import crypto from 'crypto';

function sendWsFrame(socket, payloadStr) {
    const payload = Buffer.from(payloadStr);
    const length = payload.length;
    let header;
    const maskKey = crypto.randomBytes(4);

    if (length <= 125) {
        header = Buffer.alloc(6);
        header[0] = 0x81;
        header[1] = 0x80 | length;
        maskKey.copy(header, 2);
    } else if (length <= 65535) {
        header = Buffer.alloc(8);
        header[0] = 0x81;
        header[1] = 0x80 | 126;
        header.writeUInt16BE(length, 2);
        maskKey.copy(header, 4);
    } else {
        header = Buffer.alloc(14);
        header[0] = 0x81;
        header[1] = 0x80 | 127;
        header.writeBigUInt64BE(BigInt(length), 2);
        maskKey.copy(header, 10);
    }

    const maskedPayload = Buffer.alloc(length);
    for (let i = 0; i < length; i++) {
        maskedPayload[i] = payload[i] ^ maskKey[i % 4];
    }

    socket.write(Buffer.concat([header, maskedPayload]));
}

const comprehensiveData = {
    "Printer Model": "CT200",
    "PrinterModel": "CT200",
    "Model": "CT200",
    "Model No": "CT200",
    "ModelNo": "CT200",
    "Model Name": "CT200",
    "ModelName": "CT200",
    "Part Number": "CT 200U",
    "PartNumber": "CT 200U",
    "Part No": "CT 200U",
    "PartNo": "CT 200U",
    "Printer Serial No": "WT2608100098",
    "PrinterSerialNo": "WT2608100098",
    "Printer Serial": "WT2608100098",
    "PrinterSerial": "WT2608100098",
    "Serial No": "WT2608100098",
    "SerialNo": "WT2608100098",
    "Serial Number": "WT2608100098",
    "SerialNumber": "WT2608100098",
    "MRP": "19,800",
    "Resolution": "203 dpi",
    "Board Serial": "BS12345",
    "BoardSerial": "BS12345",
    "Bluetooth ID": "BT12345",
    "BluetoothId": "BT12345",
    "{MODEL}": "CT200",
    "{PART_NO}": "CT 200U",
    "{SERIAL_NO}": "WT2608100098",
    "{MAC_ID}": "",
    "{MRP}": "19,800",
};

const cols = Object.keys(comprehensiveData);
const vals = Object.values(comprehensiveData);

function testPreview(labelFile, printerName) {
    return new Promise((resolve) => {
        console.log(`\nConnecting to WS 10606 for [${labelFile}] with printer [${printerName}]...`);
        const client = new net.Socket();
        let connected = false;
        const secWebSocketKey = crypto.randomBytes(16).toString('base64');

        client.connect(10606, '127.0.0.1', () => {
            console.log('Connected! Sending HTTP upgrade request...');
            const req = [
                'GET / HTTP/1.1',
                'Host: localhost:10606',
                'Upgrade: websocket',
                'Connection: Upgrade',
                `Sec-WebSocket-Key: ${secWebSocketKey}`,
                'Sec-WebSocket-Version: 13',
                '',
                ''
            ].join('\r\n');
            client.write(req);
        });

        client.on('data', (data) => {
            const str = data.toString('utf8');
            if (!connected && str.includes('101 Switching Protocols')) {
                connected = true;
                console.log('WebSocket Handshake successful! Sending PREVIEW payload...');
                const payload = {
                    Command: "PREVIEW",
                    PrinterName: printerName,
                    ConnType: '',
                    LabelFile: labelFile,
                    PrintRotation: 0,
                    Copies: 1,
                    ColumnName: cols,
                    ValueList: [vals]
                };
                sendWsFrame(client, JSON.stringify(payload));
            } else if (connected) {
                console.log(`RECEIVED PREVIEW RESPONSE! Length: ${str.length}`);
                console.log(str.substring(0, 300));
                client.destroy();
                resolve(str);
            }
        });

        client.on('error', (err) => {
            console.log(`Socket Error:`, err.message);
            resolve(null);
        });

        setTimeout(() => {
            if (!connected) console.log('Handshake Timeout!');
            client.destroy();
            resolve(null);
        }, 5000);
    });
}

async function main() {
    await testPreview('Wagtail Box label 100mm x 75mm.yix', 'POSTEK C168/300+ (Copy 2)');
    await testPreview('Wagtail Box label 100mm x 75mm.yix', '');
}

main();
