import path from 'path';
import fs from 'fs';

// Use a global variable to maintain the socket connection across Next.js API hot reloads
const globalForWhatsApp = globalThis;

if (!globalForWhatsApp.whatsapp) {
    globalForWhatsApp.whatsapp = {
        socket: null,
        qr: null,
        status: 'DISCONNECTED' // DISCONNECTED, CONNECTING, QR_READY, CONNECTED
    };
}

const whatsappState = globalForWhatsApp.whatsapp;

// Define where to store the auth session
const authFolder = path.join(process.cwd(), 'storage', 'baileys_auth');

export async function connectWhatsApp() {
    if (whatsappState.status === 'CONNECTED' || whatsappState.status === 'CONNECTING') {
        return;
    }

    whatsappState.status = 'CONNECTING';
    whatsappState.qr = null;

    if (!fs.existsSync(authFolder)) {
        fs.mkdirSync(authFolder, { recursive: true });
    }

    // Dynamic import to handle ESM module in Next.js
    const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = await import('@whiskeysockets/baileys');
    const { default: pino } = await import('pino');

    const { state, saveCreds } = await useMultiFileAuthState(authFolder);

    const socket = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
        browser: ['Quran Platform', 'Chrome', '1.0.0']
    });

    whatsappState.socket = socket;

    socket.ev.on('creds.update', saveCreds);

    socket.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            whatsappState.qr = qr;
            whatsappState.status = 'QR_READY';
        }

        if (connection === 'close') {
            const reason = lastDisconnect?.error?.output?.statusCode;
            const shouldReconnect = reason !== 401 && reason !== 403;

            whatsappState.status = 'DISCONNECTED';
            whatsappState.socket = null;
            whatsappState.qr = null;

            if (shouldReconnect) {
                setTimeout(connectWhatsApp, 5000);
            } else {
                deleteSessionFolder();
            }
        } else if (connection === 'open') {
            whatsappState.status = 'CONNECTED';
            whatsappState.qr = null;
        }
    });

    return socket;
}

export function getWhatsAppStatus() {
    return {
        status: whatsappState.status,
        qr: whatsappState.qr
    };
}

export async function logoutWhatsApp() {
    try {
        if (whatsappState.socket) {
            await whatsappState.socket.logout();
        }
    } catch (e) {}
    whatsappState.socket = null;
    whatsappState.status = 'DISCONNECTED';
    whatsappState.qr = null;
    deleteSessionFolder();
}

function deleteSessionFolder() {
    try {
        if (fs.existsSync(authFolder)) {
            fs.rmSync(authFolder, { recursive: true, force: true });
        }
    } catch (e) {
        console.error("Error deleting session folder:", e);
    }
}

export async function sendMessage(phone, message) {
    if (whatsappState.status !== 'CONNECTED' || !whatsappState.socket) {
        throw new Error("WhatsApp is not connected");
    }

    // Ensure phone number is formatted correctly (Saudi numbers)
    let formattedPhone = phone.replace(/\D/g, '');
    if (formattedPhone.startsWith('05')) {
        formattedPhone = '966' + formattedPhone.substring(1);
    } else if (formattedPhone.startsWith('5') && formattedPhone.length === 9) {
        formattedPhone = '966' + formattedPhone;
    }

    const jid = `${formattedPhone}@s.whatsapp.net`;

    // Simulate typing before sending
    try {
        await whatsappState.socket.presenceSubscribe(jid);
        await whatsappState.socket.sendPresenceUpdate('composing', jid);
        await new Promise(r => setTimeout(r, 2000 + Math.random() * 1000));
        await whatsappState.socket.sendPresenceUpdate('paused', jid);
    } catch (e) {}

    return await whatsappState.socket.sendMessage(jid, { text: message });
}
