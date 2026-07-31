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

console.log(`Creating & Deploying to Cloudflare Pages: "${projectName}"...`);

const env = {
    ...process.env,
    CLOUDFLARE_API_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: accountId
};

try {
    console.log('\n--- Step 1: Creating Pages Project ---');
    const createCmd = `npx -y wrangler pages project create "${projectName}" --production-branch "main"`;
    const createOut = execSync(createCmd, { cwd: path.join(__dirname, '..'), env, encoding: 'utf8' });
    console.log(createOut);
} catch (e) {
    console.log('Project creation output:', e.stdout || e.message);
}

import fs from 'fs';

try {
    console.log('\n--- Step 2: Preparing dist for Cloudflare Pages ---');
    const distDownloads = path.join(__dirname, '..', 'dist', 'downloads');
    if (fs.existsSync(distDownloads)) {
        fs.rmSync(distDownloads, { recursive: true, force: true });
    }

    console.log('\n--- Step 3: Deploying dist to Cloudflare Pages ---');
    const distPath = path.join(__dirname, '..', 'dist');
    const deployCmd = `npx -y wrangler pages deploy "${distPath}" --project-name "${projectName}" --branch "main"`;
    const deployOut = execSync(deployCmd, { cwd: path.join(__dirname, '..'), env, encoding: 'utf8' });
    console.log('=== Deployment Success ===');
    console.log(deployOut);
} catch (e) {
    console.error('Deployment Failed:', e.stdout || e.message);
}
