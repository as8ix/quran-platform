const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else {
            if (file.endsWith('route.js')) results.push(file);
        }
    });
    return results;
}

const apiRoutes = walk(path.join(__dirname, '../app/api'));

apiRoutes.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let modified = false;

    // Inject mosqueId extraction in GET, POST, PUT, DELETE
    const methods = ['GET', 'POST', 'PUT', 'DELETE'];
    
    methods.forEach(method => {
        // Find: export async function GET(request) { or similar
        const methodRegex = new RegExp(`export\\s+async\\s+function\\s+${method}\\s*\\(\\s*request\\s*(?:,\\s*\\{[^\\}]+\\})?\\s*\\)\\s*\\{`, 'g');
        
        content = content.replace(methodRegex, (match) => {
            if (content.includes(`x-mosque-id`) && content.indexOf(`x-mosque-id`) > content.indexOf(match) && content.indexOf(`x-mosque-id`) < content.indexOf(match) + 300) {
                // already injected
                return match;
            }
            modified = true;
            return `${match}\n    const mosqueId = request.headers.get('x-mosque-id');\n    const role = request.headers.get('x-user-role');\n`;
        });
    });

    // We can't automatically inject `where` clauses securely with Regex because every file handles `where` differently.
    // Some use let where = {}, some use prisma.model.findMany({ where: { ... } })

    if (modified) {
        // fs.writeFileSync(file, content);
        // console.log('Modified:', file);
    }
});

console.log("Found", apiRoutes.length, "routes.");
