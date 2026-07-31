import fs from 'fs';
import path from 'path';
import net from 'net';
import crypto from 'crypto';

const webDir = 'f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web';
const templateDir = path.join(webDir, 'Templates');

console.log('--- Listing files in Web ---');
const webFiles = fs.readdirSync(webDir).filter(f => f.toLowerCase().endsWith('.yix'));
console.log('Files in Web root:', webFiles);

console.log('\n--- Listing files in Web/Templates ---');
const templateFiles = fs.readdirSync(templateDir).filter(f => f.toLowerCase().endsWith('.yix'));
console.log('Files in Web/Templates:', templateFiles);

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

function testPreview(labelFile, printerName) {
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
                    PrinterName: printerName,
                    ConnType: '',
                    LabelFile: labelFile,
                    PrintRotation: 0,
                    Copies: 1,
                    ColumnName: ["Printer Model", "Serial No", "MRP"],
                    ValueList: [["CT200", "WT2608100098", "19,800"]]
                };
                sendWsFrame(client, JSON.stringify(payload));
            } else if (connected) {
                console.log(`\n=== Preview Response for [${labelFile}] on [${printerName}] ===`);
                console.log(str.substring(0, 250));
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

async function runTests() {
    console.log('\n--- Testing Preview Commands ---');
    await testPreview('WAGTAIL PRINTER LABEL.yix', 'iDPRT iT4B (300 dpi)');
    await testPreview('WAG PRINTER LABEL.yix', 'iDPRT iT4B (300 dpi)');
    await testPreview('printer label.yix', 'iDPRT iT4B (300 dpi)');
}

runTests();
