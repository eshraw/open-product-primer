#!/usr/bin/env node
// tsc only compiles .ts files. The bundled skills (src/skills/<name>/SKILL.md + reference.md) and
// the remaining PM-loop workflow definitions (src/workflows/*.schema.yaml / *.template.md) are
// plain assets that must be copied into dist/ next to the compiled code that reads them.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Start clean so a file deleted from src/ does not linger in dist/ — both directories are
// enumerated at runtime to decide what to install.
function copyTree(rel, keep) {
  const src = path.join(root, 'src', rel);
  const dist = path.join(root, 'dist', rel);
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      copyTree(path.join(rel, entry.name), keep);
    } else if (keep(entry.name)) {
      fs.copyFileSync(path.join(src, entry.name), path.join(dist, entry.name));
    }
  }
}

const assets = (name) => name.endsWith('.yaml') || name.endsWith('.md');
copyTree('workflows', assets);
copyTree('skills', assets);
