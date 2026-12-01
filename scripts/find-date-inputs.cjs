const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const file of fs.readdirSync(dir)) {
    const full = path.join(dir, file);
    if (fs.statSync(full).isDirectory()) {
      results = results.concat(walk(full));
    } else if (full.endsWith('.tsx') || full.endsWith('.ts')) {
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        if (line.includes('type="date"') || line.includes("type='date'")) {
          results.push({ file: path.relative('D:\\ManStat-Modern', full).replace(/\\/g, '/'), line: idx + 1, text: line.trim() });
        }
      });
    }
  }
  return results;
}

const list = walk('D:\\ManStat-Modern\\src');
console.log(`Found ${list.length} date inputs:`);
list.forEach(item => {
  console.log(`${item.file}:${item.line} -> ${item.text}`);
});
