import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

const dbLines = new DatabaseSync('app/data/mushaf/qpc-v2-15-lines.db');
const dbWords = new DatabaseSync('app/data/mushaf/qpc-v2.db');

// Find the max word index for every surah & ayah combination
const maxWordsRows = dbWords.prepare('SELECT surah, ayah, MAX(word) as maxWord FROM words GROUP BY surah, ayah').all();
const ayahEndSet = new Set();
maxWordsRows.forEach(r => {
    ayahEndSet.add(`${r.surah}:${r.ayah}:${r.maxWord}`);
});

const pagesData = {};

const linesStmt = dbLines.prepare('SELECT page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number FROM pages ORDER BY page_number ASC, line_number ASC');
const wordsStmt = dbWords.prepare('SELECT id, location, surah, ayah, word, text FROM words WHERE id >= ? AND id <= ? ORDER BY id ASC');

const allLines = linesStmt.all();

allLines.forEach(line => {
    const pageNum = line.page_number;
    if (!pagesData[pageNum]) {
        pagesData[pageNum] = { pageNumber: pageNum, lines: [] };
    }

    let words = [];
    if (line.line_type === 'ayah' && line.first_word_id && line.last_word_id) {
        const rawWords = wordsStmt.all(line.first_word_id, line.last_word_id);
        words = rawWords.map(w => {
            const key = `${w.surah}:${w.ayah}:${w.word}`;
            const isEndSymbol = ayahEndSet.has(key);
            return {
                ...w,
                isEndSymbol
            };
        });
    }

    pagesData[pageNum].lines.push({
        lineNumber: line.line_number,
        lineType: line.line_type,
        isCentered: Boolean(line.is_centered),
        surahNumber: line.surah_number ? parseInt(line.surah_number) : null,
        words
    });
});

const outputPath = path.join(process.cwd(), 'app', 'data', 'mushaf', 'qpc_v2_pages_complex.json');
fs.writeFileSync(outputPath, JSON.stringify(pagesData));
console.log('Successfully regenerated qpc_v2_pages_complex.json with isEndSymbol flag!');
