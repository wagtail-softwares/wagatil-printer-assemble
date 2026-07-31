
import electron from 'electron';
const { app, BrowserWindow } = electron;
import path from 'path';
import { fileURLToPath } from 'url';
import { fork, execSync } from 'child_process';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let serverProcess = null;
let logStream = null;
let mainWindow = null;

function initLogging() {
    try {
        const logDir = app.getPath('userData');
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
        const logPath = path.join(logDir, 'server_log.txt');
        logStream = fs.createWriteStream(logPath, { flags: 'w' });
        log(`=== Wagtail Printer Assemble Log started at ${new Date().toISOString()} ===`);
    } catch (e) {
        console.error('Failed to initialize file logging:', e);
    }
}

function log(message, isError = false) {
    const formatted = `[${new Date().toISOString()}] [${isError ? 'ERROR' : 'INFO'}] ${message}\n`;
    console.log(formatted.trim());
    if (logStream) {
        logStream.write(formatted);
    }
}

function startServer() {
    initLogging();

    let serverPath = path.join(__dirname, '../server/server.js');
    if (serverPath.includes('app.asar')) {
        serverPath = serverPath.replace('app.asar', 'app.asar.unpacked');
    }
    
    const userDataPath = app.getPath('userData');
    log(`Starting server process at: ${serverPath}`);
    log(`User data path (for DB/Web): ${userDataPath}`);

    // Sync Web folder to userData/Web
    // In packaged Exe: extraResources copies Web → resources/Web
    // In dev: Web folder is at project root (one level up from electron/)
    const sourceWebPath = app.isPackaged
        ? path.join(process.resourcesPath, 'Web')
        : path.join(__dirname, '../Web');
    const targetWebPath = path.join(userDataPath, 'Web');
    
    log(`Source Web path: ${sourceWebPath}`);
    log(`Target Web path in userData: ${targetWebPath}`);
    
    if (process.platform === 'win32') {
        try {
            execSync('taskkill /F /IM WagLabelWebPrintService.exe /T', { stdio: 'ignore' });
            log('Terminated any running Print Service instances to release file locks.');
        } catch (e) {
            // Not running
        }
    }
    
    try {
        if (fs.existsSync(sourceWebPath)) {
            fs.mkdirSync(targetWebPath, { recursive: true });
            
            const files = fs.readdirSync(sourceWebPath);
            for (const file of files) {
                const srcFile = path.join(sourceWebPath, file);
                const destFile = path.join(targetWebPath, file);
                try {
                    const stat = fs.statSync(srcFile);
                    if (stat.isDirectory()) {
                        if (!fs.existsSync(destFile)) {
                            fs.mkdirSync(destFile, { recursive: true });
                            fs.cpSync(srcFile, destFile, { recursive: true });
                        } else if (file === 'Templates') {
                            fs.cpSync(srcFile, destFile, { recursive: true, force: true });
                        }
                    } else {
                        if (file.endsWith('.xml') || file.endsWith('.lic')) {
                            if (!fs.existsSync(destFile)) {
                                fs.copyFileSync(srcFile, destFile);
                            }
                        } else {
                            fs.copyFileSync(srcFile, destFile);
                        }
                    }
                } catch (fileErr) {
                    log(`File sync warning (${file}): ${fileErr.message}`);
                }
            }
            log(`Successfully synced Web folder files to userData.`);
        } else {
            log(`Source Web folder not found at: ${sourceWebPath}`, true);
        }
    } catch (err) {
        log(`Error syncing Web folder: ${err.message}`, true);
    }

    serverProcess = fork(serverPath, [], {
        env: { 
            ...process.env, 
            NODE_ENV: 'production', 
            PORT: 5500,
            USER_DATA_PATH: userDataPath
        },
        stdio: ['ignore', 'pipe', 'pipe', 'ipc']
    });

    serverProcess.stdout.on('data', (data) => {
        const text = data.toString().trim();
        log(text);
        if (text.includes('Server running on port 5500')) {
            if (mainWindow) {
                log('Backend server running on port 5500. Navigating window now...');
                mainWindow.loadURL('http://localhost:5500').catch(e => {
                    log(`loadURL error: ${e.message}`, true);
                });
            }
        }
    });

    serverProcess.stderr.on('data', (data) => {
        log(data.toString().trim(), true);
    });

    serverProcess.on('error', (err) => {
        log(`Failed to start server: ${err.message}\n${err.stack}`, true);
    });

    serverProcess.on('exit', (code, signal) => {
        log(`Server exited with code ${code} and signal ${signal}`);
    });
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 850,
        icon: path.join(__dirname, '../build/icon.png'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: false
        },
    });

    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
        log(`Page failed to load (${errorCode}): ${errorDescription} at ${validatedURL}`, true);
    });

    const attemptLoad = () => {
        if (!app.isPackaged) {
            mainWindow.loadURL('http://localhost:5173');
            return;
        }
        mainWindow.loadURL('http://localhost:5500').catch((err) => {
            log(`Waiting for backend server on http://localhost:5500... (${err.message})`);
            setTimeout(attemptLoad, 500);
        });
    };

    attemptLoad();
}

app.whenReady().then(() => {
    startServer();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (serverProcess) {
        serverProcess.kill();
    }
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
