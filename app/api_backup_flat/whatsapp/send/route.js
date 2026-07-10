import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();
const WA_SERVER = process.env.WA_SERVER_URL || 'http://localhost:3001';

async function processMessages(students, messageTemplate, delayMode = 'normal', recipientType, mediaInfo = null) {
    const delays = {
        fast:   [5000,  10000],
        normal: [10000, 20000],
        safe:   [20000, 35000],
    };
    const [minDelay, maxDelay] = delays[delayMode] || delays.normal;

    for (let i = 0; i < students.length; i++) {
        const student = students[i];
        const phone = recipientType === 'parent'
            ? (student.parentPhone || student.phone)
            : (student.phone || student.parentPhone);
        if (!phone) continue;

        let message = messageTemplate
            .replace(/\[اسم_الطالب\]/g, student.name)
            .replace(/\[حالة_الرسوم_صيفي\]/g, student.feeStatusSummer || '')
            .replace(/\[حالة_الرسوم_ترم١\]/g, student.feeStatusTerm1 || '')
            .replace(/\[حالة_الرسوم_ترم٢\]/g, student.feeStatusTerm2 || '');

        try {
            await fetch(`${WA_SERVER}/send`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, message, mediaInfo })
            });
            console.log(`[WA] Sent to ${student.name}`);
        } catch (e) {
            console.error(`[WA] Failed to send to ${phone}:`, e.message);
        }

        if (i < students.length - 1) {
            const delay = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
            await new Promise(r => setTimeout(r, delay));
        }
    }
    
    // Clean up temporary file after sending
    if (mediaInfo && mediaInfo.path) {
        try {
            fs.unlinkSync(mediaInfo.path);
            console.log(`[WA] Cleaned up temporary file: ${mediaInfo.path}`);
        } catch (e) {
            console.error(`[WA] Failed to clean up file:`, e.message);
        }
    }
    
    console.log('[WA] Done sending all messages');
}

export async function POST(req) {
    try {
        // Check WA server status first
        const statusRes = await fetch(`${WA_SERVER}/status`).catch(() => null);
        if (!statusRes) {
            return NextResponse.json({ error: 'خادم الواتساب غير مشغّل' }, { status: 503 });
        }
        const { status } = await statusRes.json();
        if (status !== 'CONNECTED') {
            return NextResponse.json({ error: 'الواتساب غير متصل' }, { status: 400 });
        }

        const formData = await req.formData();
        const targetGroup = formData.get('targetGroup');
        const messageTemplate = formData.get('messageTemplate');
        const testPhone = formData.get('testPhone');
        const delayMode = formData.get('delayMode');
        const recipientType = formData.get('recipientType');
        const attachment = formData.get('attachment');

        if (!messageTemplate?.trim()) {
            return NextResponse.json({ error: 'الرسالة فارغة' }, { status: 400 });
        }

        // Handle attachment
        let mediaInfo = null;
        if (attachment && attachment.size > 0) {
            const MAX_SIZE = 16 * 1024 * 1024; // 16MB
            if (attachment.size > MAX_SIZE) {
                return NextResponse.json({ error: 'حجم الملف يتجاوز 16 ميجابايت' }, { status: 400 });
            }

            const bytes = await attachment.arrayBuffer();
            const buffer = Buffer.from(bytes);
            
            // Generate a safe unique filename in /tmp directory
            const tempDir = '/tmp';
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            const safeName = attachment.name.replace(/[^a-zA-Z0-9.-]/g, '_');
            const filepath = path.join(tempDir, `${Date.now()}_${safeName}`);
            
            fs.writeFileSync(filepath, buffer);
            
            mediaInfo = {
                path: filepath,
                mimetype: attachment.type,
                fileName: attachment.name
            };
        }

        // TEST MODE - send to single number directly
        if (targetGroup === 'TEST') {
            if (!testPhone) {
                if (mediaInfo) fs.unlinkSync(mediaInfo.path);
                return NextResponse.json({ error: 'رقم الاختبار مفقود' }, { status: 400 });
            }
            
            // Try to find if this phone belongs to a registered student to use their real name
            let testMessage = messageTemplate;
            const existingStudent = await prisma.student.findFirst({
                where: {
                    OR: [
                        { phone: testPhone },
                        { parentPhone: testPhone }
                    ]
                }
            });

            if (existingStudent) {
                testMessage = messageTemplate
                    .replace(/\[اسم_الطالب\]/g, existingStudent.name)
                    .replace(/\[حالة_الرسوم_صيفي\]/g, existingStudent.feeStatusSummer || '')
                    .replace(/\[حالة_الرسوم_ترم١\]/g, existingStudent.feeStatusTerm1 || '')
                    .replace(/\[حالة_الرسوم_ترم٢\]/g, existingStudent.feeStatusTerm2 || '');
            } else {
                testMessage = messageTemplate
                    .replace(/\[اسم_الطالب\]/g, 'طالب تجريبي')
                    .replace(/\[حالة_الرسوم_صيفي\]/g, 'غير مسدد')
                    .replace(/\[حالة_الرسوم_ترم١\]/g, 'مسدد')
                    .replace(/\[حالة_الرسوم_ترم٢\]/g, 'معفى');
            }

            const sendRes = await fetch(`${WA_SERVER}/send`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: testPhone, message: testMessage, mediaInfo })
            });
            
            // Clean up test file immediately
            if (mediaInfo) {
                try { fs.unlinkSync(mediaInfo.path); } catch (e) {}
            }
            
            if (sendRes.ok) {
                return NextResponse.json({ success: true, message: `✅ تم إرسال رسالة اختبار لـ ${testPhone}` });
            } else {
                const err = await sendRes.json();
                return NextResponse.json({ error: err.error || 'فشل الإرسال' }, { status: 500 });
            }
        }

        let students = [];
        if (targetGroup === 'ALL') {
            students = await prisma.student.findMany();
        } else if (targetGroup === 'PENDING_TERM1') {
            students = await prisma.student.findMany({ where: { feeStatusTerm1: 'PENDING' } });
        } else if (targetGroup === 'PENDING_TERM2') {
            students = await prisma.student.findMany({ where: { feeStatusTerm2: 'PENDING' } });
        } else if (targetGroup === 'PENDING_SUMMER') {
            students = await prisma.student.findMany({ where: { feeStatusSummer: 'PENDING' } });
        } else if (targetGroup?.startsWith('HALAQA_')) {
            const halaqaId = parseInt(targetGroup.replace('HALAQA_', ''));
            students = await prisma.student.findMany({ where: { halaqaId } });
        }

        students = students.filter(s => s.parentPhone || s.phone);
        if (students.length === 0) {
            if (mediaInfo) fs.unlinkSync(mediaInfo.path);
            return NextResponse.json({ error: 'لم يتم العثور على أرقام هواتف للفئة المحددة' }, { status: 404 });
        }

        // Fire and forget
        processMessages(students, messageTemplate, delayMode, recipientType, mediaInfo);

        return NextResponse.json({
            success: true,
            message: `جاري الإرسال لـ ${students.length} طالب/ولي أمر في الخلفية. يمكنك إغلاق الصفحة.`
        });
    } catch (error) {
        console.error("Send API error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

