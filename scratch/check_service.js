import net from 'net';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function checkProcess() {
    try {
        const { stdout } = await execAsync('tasklist /FI "IMAGENAME eq WagLabelWebPrintService.exe"');
        console.log('Tasklist output:');
        console.log(stdout);
    } catch (e) {
        console.error('Tasklist error:', e.message);
    }
}

async function checkPort() {
    return new Promise((resolve) => {
        const client = new net.Socket();
        client.connect(10606, '127.0.0.1', () => {
            console.log('Port 10606 IS OPEN and listening!');
            client.destroy();
            resolve(true);
        });
        client.on('error', (err) => {
            console.log('Port 10606 error:', err.message);
            resolve(false);
        });
    });
}

async function main() {
    await checkProcess();
    await checkPort();
}

main();
