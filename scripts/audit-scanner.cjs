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
    } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk(path.join(__dirname, '../src'));
console.log('Total files found:', files.length);

const patterns = [
  { name: 'MOCK/DUMMY', regex: /(mock|dummy|fake|sample)/i },
  { name: 'DEMO', regex: /\bdemo\b/i },
  { name: 'PLACEHOLDER_STRING', regex: /(XX\/|ศธ\s*XX|04052\.XX)/ },
  { name: 'INITIAL_IMPORT', regex: /INITIAL_/ },
  { name: 'EXAMPLE_NAME', regex: /(ตัวอย่าง|ข้าราชการ ตัวอย่าง)/ },
  { name: 'STATIC_COUNTER', regex: /(totalStaff:\s*15|14\s*คน|15\s*คน)/ }
];

for (const file of files) {
  if (file.includes('.test.') || file.includes('__tests__')) continue;
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, i) => {
    for (const pat of patterns) {
      if (pat.regex.test(line)) {
        console.log(`${path.relative(path.join(__dirname, '..'), file)}:${i+1} [${pat.name}]: ${line.trim().slice(0, 120)}`);
        break;
      }
    }
  });
}
