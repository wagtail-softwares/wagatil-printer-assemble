import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', 'server', '.env') });

const accessKey = process.env.R2_ACCESS_KEY_ID;
const secretKey = process.env.R2_SECRET_ACCESS_KEY;
const accountId = process.env.CF_ACCOUNT_ID;
const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
const bucket = process.env.R2_BUCKET_NAME || 'wagatil-printer-data';

function hmacSha256(key, data) {
    return crypto.createHmac('sha256', key).update(data).digest();
}

function hashSha256(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
}

function getSignatureKey(key, dateStamp, regionName, serviceName) {
    const kDate = hmacSha256(Buffer.from('AWS4' + key, 'utf8'), dateStamp);
    const kRegion = hmacSha256(kDate, regionName);
    const kService = hmacSha256(kRegion, serviceName);
    const kSigning = hmacSha256(kService, 'aws4_request');
    return kSigning;
}

async function r2Request(method, objectKey, body = '', contentType = 'application/octet-stream') {
    const region = 'auto';
    const service = 's3';
    const host = `${accountId}.r2.cloudflarestorage.com`;
    const canonicalUri = `/${bucket}/${encodeURIComponent(objectKey).replace(/%2F/g, '/')}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:\-]|\.\d{3}/g, '');
    const dateStamp = amzDate.substring(0, 8);

    const payloadHash = hashSha256(body);

    const canonicalHeaders = [
        `content-type:${contentType}`,
        `host:${host}`,
        `x-amz-content-sha256:${payloadHash}`,
        `x-amz-date:${amzDate}`,
        ''
    ].join('\n');

    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = [
        method,
        canonicalUri,
        '', // query string
        canonicalHeaders,
        signedHeaders,
        payloadHash
    ].join('\n');

    const algorithm = 'AWS4-HMAC-SHA256';
    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
        algorithm,
        amzDate,
        credentialScope,
        hashSha256(canonicalRequest)
    ].join('\n');

    const signingKey = getSignatureKey(secretKey, dateStamp, region, service);
    const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

    const authorizationHeader = `${algorithm} Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const url = `${endpoint}/${bucket}/${encodeURIComponent(objectKey).replace(/%2F/g, '/')}`;

    console.log(`Sending R2 ${method} request to: ${url}`);

    const res = await fetch(url, {
        method,
        headers: {
            'Content-Type': contentType,
            'Host': host,
            'x-amz-date': amzDate,
            'x-amz-content-sha256': payloadHash,
            'Authorization': authorizationHeader
        },
        body: method === 'GET' || method === 'HEAD' ? undefined : body
    });

    const status = res.status;
    const text = await res.text();
    console.log(`R2 Response Status: ${status}`);
    console.log(`R2 Response Text:`, text.substring(0, 250));

    return { status, text };
}

async function main() {
    console.log('Testing R2 SigV4 Upload...');
    const result = await r2Request('PUT', 'test_cloud.txt', 'Wagatil Cloud Sync Test', 'text/plain');
    if (result.status === 200) {
        console.log('R2 Upload SUCCESSFUL!');
        await r2Request('GET', 'test_cloud.txt', '', 'text/plain');
    }
}

main();
