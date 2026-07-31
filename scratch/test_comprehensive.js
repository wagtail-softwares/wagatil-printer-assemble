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
    // Literal field names (various space and casing variants)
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

    // Bracket style placeholders
    "{MODEL}": "CT200",
    "{PART_NO}": "CT 200U",
    "{SERIAL_NO}": "WT2608100098",
    "{MAC_ID}": "",
    "{MRP}": "19,800",
};

const cols = Object.keys(comprehensiveData);
const vals = Object.values(comprehensiveData);

function testPreview(labelFile) {
    return new Promise((resolve) => {
        const client = new net.Socket();
        let connected = false;
        const secWebSocketKey = crypto.randomBytes(16).toString('base64');

        client.connect(10606, '127.0.0.1', () => {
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
                const payload = {
                    Command: "PREVIEW",
                    PrinterName: "iDPRT iT4B (300 dpi)",
                    ConnType: '',
                    LabelFile: labelFile,
                    PrintRotation: 0,
                    Copies: 1,
                    ColumnName: cols,
                    ValueList: [vals]
                };
                sendWsFrame(client, JSON.stringify(payload));
            } else if (connected) {
                console.log(`\n=== Response for [${labelFile}] ===`);
                if (str.includes('"HAS_ERR":false') || str.includes('"CMD":"PREVIEW"')) {
                    console.log('SUCCESS! Response length:', str.length);
                    console.log(str.substring(0, 150) + '...');
                } else {
                    console.log(str.substring(0, 300));
                }
                client.destroy();
                resolve(str);
            }
        });

        client.on('error', (err) => {
            console.log(`Error testing [${labelFile}]:`, err.message);
            resolve(null);
        });

        setTimeout(() => {
            client.destroy();
            resolve(null);
        }, 4000);
    });
}

async function main() {
    console.log('Testing Preview with comprehensive column names...');
    await testPreview('WAG PRINTER LABEL.yix');
    await testPreview('printer label.yix');
    await testPreview('WAGBOX.yix');
    await testPreview('Wagatil Box Label 100mm x 75mm.yix');
    await testPreview('Wagtail Box label 100mm x 75mm.yix');
}

main();
