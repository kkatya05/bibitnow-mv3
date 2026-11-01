import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'BibItNow MV3 (development)',
  version: '0.1.0',
  description: 'Modern browser citation tools with optional future AI-assisted extraction.',
  action: { default_popup: 'src/popup/index.html' },
  background: { service_worker: 'src/background/index.ts', type: 'module' },
  permissions: ['activeTab', 'scripting', 'storage'],
});
