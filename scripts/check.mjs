import {readdirSync, readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import path from 'node:path';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = name => readFileSync(name, 'utf8');
const {version} = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
assert.equal(lock.packages[''].version, version, 'Refresh package-lock.json');

const markers = {
  'windows/setup.iss': ['AppVersion=' + version, 'LazyCue-Setup-' + version + '-x64'],
  'windows/Studio.cs': ['AssemblyVersion("' + version + '.0")','AssemblyFileVersion("' + version + '.0")'],
  'public/index.html': [version],
  'public/locale.js': [version],
  'public/studio.js': [version],
  '.github/workflows/windows.yml': ['release-' + version + '.md', 'v' + version, 'LazyCue-Setup-' + version + '-x64'],
  ['windows/release-' + version + '.md']: [version],
  'README.md': [version],
  'README.uk.md': [version]
};
for (const [file, values] of Object.entries(markers)) {
  const source = read(file);
  for (const value of values) assert.ok(source.includes(value), file + ' must contain ' + value);
}

const files = ['server.mjs'];
for (const dir of ['lib','public','scripts','windows','test','studio2']) {
  for (const file of readdirSync(dir, {recursive:true})) {
    if (/\.[cm]?js$/.test(file)) files.push(path.join(dir, file));
  }
}
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], {stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(1);
}
console.log('LazyCue ' + version + ' · version markers and ' + files.length + ' JS files OK');
