#!/usr/bin/env node
// tsc only compiles .ts files. The bundled skills (src/skills/<name>/SKILL.md + reference.md) are
// plain assets that must be copied into dist/ next to the compiled code that reads them. (The PM
// copilot's workflow definitions moved to packages/pm in BET-092.)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Start clean so a file deleted from src/ does not linger in dist/ — the skills directory is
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
// dist/workflows/ from before BET-092 must not linger in a local build.
fs.rmSync(path.join(root, 'dist', 'workflows'), { recursive: true, force: true });
copyTree('skills', assets);
