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

function testPath(labelFile) {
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
                    PrinterName: "Wagtail CT-200",
                    ConnType: '',
                    LabelFile: labelFile,
                    PrintRotation: 0,
                    Copies: 1,
                    ColumnName: ["Printer Model", "Serial No", "MRP"],
                    ValueList: [["Test Model", "WT2608100001", "19,800"]]
                };
                sendWsFrame(client, JSON.stringify(payload));
            } else if (connected) {
                console.log(`\n=== Response for [${labelFile}] ===`);
                console.log(str.substring(0, 200));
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
    console.log('Testing path resolution...');
    await testPath('123wag.yix');
    await testPath('Templates\\123wag.yix');
    await testPath('f:\\WAGATIL WEBS\\Wagatil printer assemble\\Web\\Templates\\123wag.yix');
}

main();
