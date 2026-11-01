import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

const out = resolve('dist');
const manifestPath = resolve(out, 'manifest.json');
if (!existsSync(manifestPath)) throw new Error('Missing dist/manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

if (manifest.manifest_version !== 3) throw new Error('Expected Manifest V3');
if (manifest.background?.type !== 'module') throw new Error('Expected module service worker');
const required = ['activeTab', 'scripting', 'storage'];
for (const permission of required) {
  if (!manifest.permissions?.includes(permission)) throw new Error(`Missing permission: ${permission}`);
}

for (const entry of [manifest.action?.default_popup, manifest.background?.service_worker]) {
  if (!entry || typeof entry !== 'string') throw new Error('Popup or worker entry missing from manifest');
  if (entry.startsWith('/') || entry.includes('..')) throw new Error(`Unsafe entry path: ${entry}`);
  if (!existsSync(resolve(out, entry))) throw new Error(`Missing built file: ${entry}`);
}

console.log('Manifest V3 and built popup/service worker verified');
