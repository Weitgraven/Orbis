/** Writes THIRD-PARTY-NOTICES.txt: the license texts of everything that is built into the app. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const texts = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && /^(licen[cs]e|notice|copying)/i.test(f.name))
    .map((f) => readFileSync(join(dir, f.name), 'utf8').replace(/\r\n/g, '\n').trim())
    .sort();

/** The production dependencies of the web part, found the way Node resolves them. */
function npmPackages() {
  const found = new Map();
  const visit = (name, from) => {
    let dir = from;
    while (!existsSync(join(dir, 'node_modules', name, 'package.json'))) {
      if (dirname(dir) === dir) return; // An optional dependency that is not installed.
      dir = dirname(dir);
    }
    const at = join(dir, 'node_modules', name);
    const pkg = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8'));
    const id = `${pkg.name} ${pkg.version}`;
    if (found.has(id)) return;
    found.set(id, { id, license: pkg.license ?? 'see text', texts: texts(at) });
    for (const dep of Object.keys(pkg.dependencies ?? {})) visit(dep, at);
  };
  const root = process.cwd();
  for (const dep of Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies)) visit(dep, root);
  return [...found.values()];
}

/** The Rust crates, for every platform, without the app itself. */
function crates() {
  const meta = JSON.parse(execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--manifest-path', 'src-tauri/Cargo.toml'], { maxBuffer: 1 << 28 }));
  return meta.packages
    .filter((p) => p.source)
    .map((p) => ({ id: `${p.name} ${p.version}`, license: p.license ?? 'see text', texts: texts(dirname(p.manifest_path)) }));
}

const all = [...npmPackages(), ...crates()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
// Many packages carry the same text word for word; print each once, with everything it covers.
const byText = new Map();
for (const p of all) {
  const text = p.texts.join('\n\n') || `No license file is shipped with this package. Declared license: ${p.license}`;
  byText.set(text, [...(byText.get(text) ?? []), `${p.id} (${p.license})`]);
}
const rule = '-'.repeat(78);
const blocks = [...byText].map(([text, ids]) => `${rule}\n${ids.join('\n')}\n${rule}\n\n${text}\n`);
writeFileSync('THIRD-PARTY-NOTICES.txt', `Orbis is built with the software below.\n\n${blocks.join('\n')}`);
console.log(`${all.length} packages, ${all.filter((p) => !p.texts.length).length} without a license file`);
