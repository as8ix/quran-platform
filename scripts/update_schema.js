const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// Add Mosque model at the end
if (!schema.includes('model Mosque')) {
  schema += `

model Mosque {
  id        Int      @id @default(autoincrement())
  name      String
  createdAt DateTime @default(now())

  users                User[]
  halaqas              Halaqa[]
  students             Student[]
  points               Point[]
  attendances          Attendance[]
  sessions             Session[]
  quranicEvents        QuranicEvent[]
  eventAssignments     EventAssignment[]
  notifications        Notification[]
  exams                Exam[]
  holidays             Holiday[]
  studyPlanEntries     StudyPlanEntry[]
  khayrukumCertificates KhayrukumCertificate[]
  families             Family[]
}
`;
}

// Helper to add fields to a model
function addToModel(modelName) {
  const regex = new RegExp(`(model ${modelName} \\{[\\s\\S]*?)(\\n\\})`, 'g');
  schema = schema.replace(regex, (match, p1, p2) => {
    if (match.includes('mosqueId')) return match; // Already updated
    
    // Check if there is any @@index in the model
    const hasIndex = p1.includes('@@index');
    
    // Insert fields before the closing brace (and before @@index if any)
    let newFields = `  mosqueId Int? @default(1)\n  mosque Mosque? @relation(fields: [mosqueId], references: [id])\n`;
    
    if (hasIndex) {
      // Find the first @@index and insert before it
      const firstIndexPos = p1.indexOf('@@index');
      const beforeIndex = p1.substring(0, firstIndexPos);
      const afterIndex = p1.substring(firstIndexPos);
      return beforeIndex + newFields + '\n  @@index([mosqueId])\n  ' + afterIndex + p2;
    } else {
      return p1 + '\n' + newFields + '\n  @@index([mosqueId])' + p2;
    }
  });
}

const models = [
  'User', 'Halaqa', 'Student', 'Point', 'Attendance', 'Session',
  'QuranicEvent', 'EventAssignment', 'Notification', 'Exam', 'Holiday',
  'StudyPlanEntry', 'KhayrukumCertificate', 'Family'
];

models.forEach(addToModel);

fs.writeFileSync(schemaPath, schema);
console.log('Schema updated successfully!');
