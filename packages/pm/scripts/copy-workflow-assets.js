#!/usr/bin/env node
// tsc only compiles .ts files. The copilot workflow definitions (src/workflows/*.schema.yaml /
// *.template.md) are plain assets that must be copied into dist/ next to the code that reads them.
// dist/workflows/ is cleared first: the directory is enumerated at runtime to decide what to install.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src', 'workflows');
const dist = path.join(root, 'dist', 'workflows');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const name of fs.readdirSync(src)) {
  if (name.endsWith('.yaml') || name.endsWith('.md')) fs.copyFileSync(path.join(src, name), path.join(dist, name));
}
