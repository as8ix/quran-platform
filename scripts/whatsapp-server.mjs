// Standalone WhatsApp server - runs on port 3001 alongside Next.js
// Run with: node scripts/whatsapp-server.mjs

import makeWASocket, { useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import pino from 'pino';
import path from 'path';
import fs from 'fs';
import { createServer } from 'http';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authFolder = path.join(__dirname, '..', 'storage', 'baileys_auth');
const PORT = 3001;

// State
let sock = null;
let qrCode = null;
let status = 'DISCONNECTED';

async function connectWhatsApp() {
    if (status === 'CONNECTED' || status === 'CONNECTING') return;

    status = 'CONNECTING';
    qrCode = null;

    if (!fs.existsSync(authFolder)) {
        fs.mkdirSync(authFolder, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(authFolder);

    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true,
        logger: pino({ level: 'silent' }),
        browser: ['Quran Platform', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            qrCode = qr;
            status = 'QR_READY';
            console.log('[WA] QR Code ready');
        }

        if (connection === 'close') {
            const reason = lastDisconnect?.error?.output?.statusCode;
            console.log('[WA] Connection closed, reason:', reason);
            status = 'DISCONNECTED';
            sock = null;
            qrCode = null;

            const shouldReconnect = reason !== 401 && reason !== 403;
            if (shouldReconnect) {
                console.log('[WA] Reconnecting in 5s...');
                setTimeout(connectWhatsApp, 5000);
            } else {
                console.log('[WA] Logged out, clearing session');
                fs.rmSync(authFolder, { recursive: true, force: true });
            }
        } else if (connection === 'open') {
            status = 'CONNECTED';
            qrCode = null;
            console.log('[WA] Connected successfully!');
        }
    });
}

async function sendMessage(phone, message, mediaInfo = null) {
    if (status !== 'CONNECTED' || !sock) throw new Error('Not connected');

    let formatted = phone.replace(/\D/g, '');
    if (formatted.startsWith('05')) formatted = '966' + formatted.substring(1);
    else if (formatted.startsWith('5') && formatted.length === 9) formatted = '966' + formatted;

    const jid = `${formatted}@s.whatsapp.net`;

    try {
        await sock.presenceSubscribe(jid);
        await sock.sendPresenceUpdate('composing', jid);
        await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));
        await sock.sendPresenceUpdate('paused', jid);
    } catch (e) {}

    if (mediaInfo) {
        try {
            const buffer = fs.readFileSync(mediaInfo.path);
            const mime = mediaInfo.mimetype;
            
            if (mime.startsWith('image/')) {
                return await sock.sendMessage(jid, { image: buffer, caption: message });
            } else if (mime.startsWith('video/')) {
                return await sock.sendMessage(jid, { video: buffer, caption: message, mimetype: mime });
            } else {
                return await sock.sendMessage(jid, { document: buffer, caption: message, mimetype: mime, fileName: mediaInfo.fileName });
            }
        } catch (e) {
            console.error(`[WA] Failed to attach media: ${e.message}`);
            // Fallback to text if media fails
            return await sock.sendMessage(jid, { text: message });
        }
    }

    return await sock.sendMessage(jid, { text: message });
}

// Simple HTTP server
const server = createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);

    // GET /status
    if (req.method === 'GET' && url.pathname === '/status') {
        res.writeHead(200);
        res.end(JSON.stringify({ status, qr: qrCode }));
        return;
    }

    // POST /connect
    if (req.method === 'POST' && url.pathname === '/connect') {
        await connectWhatsApp();
        // Wait up to 15s for QR
        let waited = 0;
        while (status === 'CONNECTING' && waited < 15000) {
            await new Promise(r => setTimeout(r, 500));
            waited += 500;
        }
        res.writeHead(200);
        res.end(JSON.stringify({ status, qr: qrCode }));
        return;
    }

    // POST /logout
    if (req.method === 'POST' && url.pathname === '/logout') {
        try { if (sock) await sock.logout(); } catch (e) {}
        sock = null;
        status = 'DISCONNECTED';
        qrCode = null;
        try { fs.rmSync(authFolder, { recursive: true, force: true }); } catch (e) {}
        res.writeHead(200);
        res.end(JSON.stringify({ success: true }));
        return;
    }

    // POST /send
    if (req.method === 'POST' && url.pathname === '/send') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
            try {
                const { phone, message, mediaInfo } = JSON.parse(body);
                await sendMessage(phone, message, mediaInfo);
                res.writeHead(200);
                res.end(JSON.stringify({ success: true }));
            } catch (e) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: e.message }));
            }
        });
        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
    console.log(`[WA Server] Running on port ${PORT}`);
    // Auto-connect if session exists
    if (fs.existsSync(authFolder) && fs.readdirSync(authFolder).length > 0) {
        console.log('[WA Server] Found existing session, reconnecting...');
        connectWhatsApp();
    }
});
