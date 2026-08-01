import { execSync } from 'child_process';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const token = process.env.CF_API_TOKEN;
const accountId = process.env.CF_ACCOUNT_ID;
const projectName = 'wagtail-service';

console.log(`Deploying production build to Cloudflare Pages: "${projectName}"...`);
console.log('Account ID:', accountId);

import fs from 'fs';

try {
    const distPath = path.join(__dirname, '..', 'dist');
    const distDownloads = path.join(distPath, 'downloads');
    if (fs.existsSync(distDownloads)) {
        fs.rmSync(distDownloads, { recursive: true, force: true });
    }

    const cmd = `npx -y wrangler pages deploy "${distPath}" --project-name "${projectName}" --branch "main"`;
    console.log(`Running command: ${cmd}`);

    const env = {
        ...process.env,
        CLOUDFLARE_API_TOKEN: token,
        CLOUDFLARE_ACCOUNT_ID: accountId
    };

    const output = execSync(cmd, {
        cwd: path.join(__dirname, '..'),
        env,
        encoding: 'utf8'
    });

    console.log('--- Cloudflare Pages Deployment Output ---');
    console.log(output);
} catch (e) {
    console.error('Deployment Error:', e.stdout || e.message);
}
