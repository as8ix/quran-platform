import { NextResponse } from 'next/server';
import { quranData } from '@/app/data/quranData';
import path from 'path';
import fs from 'fs';

export const dynamic = 'force-dynamic';

let cachedAllPayload = null;

export async function GET() {
    try {
        if (cachedAllPayload) {
            return NextResponse.json(cachedAllPayload);
        }

        const jsonPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'qpc_v2_pages_complex.json');
        const mapPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'quran_metadata_map.json');

        if (!fs.existsSync(jsonPath)) {
            return NextResponse.json({ error: 'Data file not found' }, { status: 500 });
        }

        const complexData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        const metadataMap = fs.existsSync(mapPath) ? JSON.parse(fs.readFileSync(mapPath, 'utf8')) : { pageLookup: {} };

        // Process all 604 pages with surah names and juz/hizb/rub metadata
        const processedPages = {};

        for (let pageNum = 1; pageNum <= 604; pageNum++) {
            const rawPage = complexData[pageNum];
            if (!rawPage) continue;

            const pageMeta = metadataMap.pageLookup?.[pageNum] || { juz: 1, hizb: 1, rub: 1 };
            const lines = rawPage.lines.map(line => {
                let surahName = null;
                if (line.surahNumber) {
                    const sObj = quranData.find(s => s.id === parseInt(line.surahNumber));
                    if (sObj) surahName = sObj.name;
                }
                return {
                    ...line,
                    surahName
                };
            });

            const pageSurahs = [];
            lines.forEach(l => {
                if (l.surahName && !pageSurahs.includes(l.surahName)) {
                    pageSurahs.push(l.surahName);
                }
                l.words?.forEach(w => {
                    const sObj = quranData.find(s => s.id === w.surah);
                    if (sObj && !pageSurahs.includes(sObj.name)) {
                        pageSurahs.push(sObj.name);
                    }
                });
            });

            processedPages[pageNum] = {
                pageNumber: pageNum,
                surahNames: pageSurahs,
                juz: pageMeta.juz,
                hizb: pageMeta.hizb,
                rub: pageMeta.rub,
                lines
            };
        }

        cachedAllPayload = {
            totalPages: 604,
            pages: processedPages
        };

        return NextResponse.json(cachedAllPayload);
    } catch (e) {
        console.error("Failed to load all mushaf pages:", e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
