const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/student/page.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// Fix Review Section Labels
content = content.replace(
    /({planReviewSummaries \? `المقدار: \${formatArabicPagesCount\(planReviewSummaries\.reduce\(\(acc, s\) => acc \+ \(s\.pagesCount \|\| 0\), 0\)\)}` : `المقدار: \${formatArabicPagesCount\(intel\.review\.surahPages\)}`})/g,
    `{planReviewSummaries ? \`المقدار: \${planReviewSummaries.reduce((acc, s) => acc + (s.pagesCount || 0), 0)} آية\` : \`المقدار: \${intel.review.surahPages} آية\`}`
);

// We need to carefully replace "من الصفحة" and "إلى الصفحة" only in the Review Section
// The Review section starts around line 1224: {/* Review Section */}
// Let's split the file, find the review section index, and replace only there.
const reviewSectionStartIndex = content.indexOf('{/* Review Section */}');
if (reviewSectionStartIndex !== -1) {
    const beforeReview = content.substring(0, reviewSectionStartIndex);
    let afterReview = content.substring(reviewSectionStartIndex);

    afterReview = afterReview.replace(
        /<span className="block text-\[10px\] font-black text-amber-700\/70 dark:text-amber-400\/60 mr-2 uppercase tracking-wide text-right">من الصفحة<\/span>/g,
        '<span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-400/60 mr-2 uppercase tracking-wide text-right">من الآية</span>'
    );
    afterReview = afterReview.replace(
        /<span className="block text-\[10px\] font-black text-amber-700\/70 dark:text-amber-400\/60 mr-2 uppercase tracking-wide text-right">إلى الصفحة<\/span>/g,
        '<span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-400/60 mr-2 uppercase tracking-wide text-right">إلى الآية</span>'
    );
    afterReview = afterReview.replace(
        /<span className="block text-\[10px\] font-black text-amber-700\/70 dark:text-amber-500\/60 mr-2 uppercase tracking-wide text-right">من الصفحة<\/span>/g,
        '<span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-500/60 mr-2 uppercase tracking-wide text-right">من الآية</span>'
    );
    afterReview = afterReview.replace(
        /<span className="block text-\[10px\] font-black text-amber-700\/70 dark:text-amber-500\/60 mr-2 uppercase tracking-wide text-right">إلى الصفحة<\/span>/g,
        '<span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-500/60 mr-2 uppercase tracking-wide text-right">إلى الآية</span>'
    );

    content = beforeReview + afterReview;
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('✅ UI labels updated in student dashboard.');
