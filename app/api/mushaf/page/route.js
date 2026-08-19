import { DatabaseSync } from 'node:sqlite';
import { NextResponse } from 'next/server';
import { quranData } from '@/app/data/quranData';
import path from 'path';
import fs from 'fs';

export const dynamic = 'force-dynamic';

let cachedComplexData = null;
let dbLines = null;
let dbWords = null;

function loadComplexData() {
    if (cachedComplexData) return cachedComplexData;
    const jsonPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'qpc_v2_pages_complex.json');
    if (fs.existsSync(jsonPath)) {
        try {
            const content = fs.readFileSync(jsonPath, 'utf8');
            cachedComplexData = JSON.parse(content);
            return cachedComplexData;
        } catch (e) {
            console.error("Failed to parse qpc_v2_pages_complex.json:", e);
        }
    }
    return null;
}

function getDBs() {
    if (!dbLines) {
        const linesPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'qpc-v2-15-lines.db');
        dbLines = new DatabaseSync(linesPath);
    }
    if (!dbWords) {
        const wordsPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'qpc-v2.db');
        dbWords = new DatabaseSync(wordsPath);
    }
    return { dbLines, dbWords };
}

let cachedMetadataMap = null;
function loadMetadataMap() {
    if (cachedMetadataMap) return cachedMetadataMap;
    const mapPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'quran_metadata_map.json');
    if (fs.existsSync(mapPath)) {
        try {
            cachedMetadataMap = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
            return cachedMetadataMap;
        } catch (e) {
            console.error("Failed to parse quran_metadata_map.json:", e);
        }
    }
    return null;
}

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const pageParam = searchParams.get('page') || '1';
        let pageNumber = parseInt(pageParam);

        if (isNaN(pageNumber) || pageNumber < 1 || pageNumber > 604) {
            pageNumber = 1;
        }

        const metadataMap = loadMetadataMap();
        const pageMeta = metadataMap?.pageLookup?.[pageNumber] || { juz: 1, hizb: 1, rub: 1 };

        // Try pre-generated complex dataset first for maximum performance
        const complexData = loadComplexData();
        if (complexData && complexData[pageNumber]) {
            const rawPage = complexData[pageNumber];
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

            return NextResponse.json({
                pageNumber,
                surahNames: pageSurahs,
                juz: pageMeta.juz,
                hizb: pageMeta.hizb,
                rub: pageMeta.rub,
                lines
            });
        }

        // Fallback to direct SQLite queries
        const { dbLines, dbWords } = getDBs();

        const linesStmt = dbLines.prepare('SELECT page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number FROM pages WHERE page_number = ? ORDER BY line_number ASC');
        const rawLines = linesStmt.all(pageNumber);

        const wordsStmt = dbWords.prepare('SELECT id, location, surah, ayah, word, text FROM words WHERE id >= ? AND id <= ? ORDER BY id ASC');

        const lines = rawLines.map(line => {
            let words = [];
            if (line.line_type === 'ayah' && line.first_word_id && line.last_word_id) {
                words = wordsStmt.all(line.first_word_id, line.last_word_id);
            }

            let surahName = null;
            if (line.surah_number) {
                const sObj = quranData.find(s => s.id === parseInt(line.surah_number));
                if (sObj) surahName = sObj.name;
            }

            return {
                lineNumber: line.line_number,
                lineType: line.line_type,
                isCentered: Boolean(line.is_centered),
                surahNumber: line.surah_number ? parseInt(line.surah_number) : null,
                surahName,
                words
            };
        });

        const pageSurahs = [];
        lines.forEach(l => {
            if (l.surahName && !pageSurahs.includes(l.surahName)) {
                pageSurahs.push(l.surahName);
            }
            l.words.forEach(w => {
                const sObj = quranData.find(s => s.id === w.surah);
                if (sObj && !pageSurahs.includes(sObj.name)) {
                    pageSurahs.push(sObj.name);
                }
            });
        });

        return NextResponse.json({
            pageNumber,
            surahNames: pageSurahs,
            lines
        });
    } catch (error) {
        console.error("GET Mushaf Page Error:", error);
        return NextResponse.json({ error: 'Failed to load mushaf page' }, { status: 500 });
    }
}
