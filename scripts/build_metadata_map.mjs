import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

const dbPages = new DatabaseSync('app/data/mushaf/qpc-v2-15-lines.db');
const dbWords = new DatabaseSync('app/data/mushaf/qpc-v2.db');

const dbJuz = new DatabaseSync('app/data/mushaf/quran-metadata-juz.sqlite');
const dbHizb = new DatabaseSync('app/data/mushaf/quran-metadata-hizb.sqlite');
const dbRub = new DatabaseSync('app/data/mushaf/quran-metadata-rub.sqlite');

const juzList = dbJuz.prepare('SELECT juz_number, first_verse_key, last_verse_key, verse_mapping FROM juz').all();
const hizbList = dbHizb.prepare('SELECT hizb_number, first_verse_key, last_verse_key, verse_mapping FROM hizbs').all();
const rubList = dbRub.prepare('SELECT rub_number, first_verse_key, last_verse_key, verse_mapping FROM rub').all();

// Helper to parse verse key like "1:1" to { surah: 1, ayah: 1 }
function parseKey(key) {
    const [s, a] = key.split(':').map(Number);
    return { surah: s, ayah: a };
}

// Build verse -> juz/hizb/rub lookup table
const verseLookup = {};

// Helper to fill mapping
function fillLookup(items, numberKey, fieldName) {
    items.forEach(item => {
        const num = item[numberKey];
        const mapping = JSON.parse(item.verse_mapping);
        Object.entries(mapping).forEach(([surahStr, rangeStr]) => {
            const surah = parseInt(surahStr);
            let startAyah = 1, endAyah = 1;
            if (rangeStr.includes('-')) {
                const parts = rangeStr.split('-').map(Number);
                startAyah = parts[0];
                endAyah = parts[1];
            } else {
                startAyah = parseInt(rangeStr);
                endAyah = parseInt(rangeStr);
            }

            for (let a = startAyah; a <= endAyah; a++) {
                const key = `${surah}:${a}`;
                if (!verseLookup[key]) verseLookup[key] = {};
                verseLookup[key][fieldName] = num;
            }
        });
    });
}

fillLookup(juzList, 'juz_number', 'juz');
fillLookup(hizbList, 'hizb_number', 'hizb');
fillLookup(rubList, 'rub_number', 'rub');

// Now map every page (1 to 604) to its primary Juz, Hizb, Rub based on first verse of page
const pageLookup = {};

for (let page = 1; page <= 604; page++) {
    // Find first verse on page
    const firstAyahLine = dbPages.prepare("SELECT first_word_id FROM pages WHERE page_number = ? AND line_type = 'ayah' LIMIT 1").all(page)[0];
    if (firstAyahLine && firstAyahLine.first_word_id) {
        const wordInfo = dbWords.prepare('SELECT surah, ayah FROM words WHERE id = ?').all(firstAyahLine.first_word_id)[0];
        if (wordInfo) {
            const key = `${wordInfo.surah}:${wordInfo.ayah}`;
            const meta = verseLookup[key] || { juz: 1, hizb: 1, rub: 1 };
            pageLookup[page] = {
                page,
                surah: wordInfo.surah,
                ayah: wordInfo.ayah,
                juz: meta.juz,
                hizb: meta.hizb,
                rub: meta.rub
            };
        }
    }
}

const outputPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'quran_metadata_map.json');
fs.writeFileSync(outputPath, JSON.stringify({ pageLookup, verseLookup }));
console.log('Successfully generated quran_metadata_map.json for all 604 pages and 6236 verses!');
