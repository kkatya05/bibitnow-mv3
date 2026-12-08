import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'BibItNow MV3 (development)',
  version: '0.1.0',
  description:
    'Modern browser citation tools with optional AI-assisted metadata recovery.',

  action: {
    default_popup: 'src/popup/index.html',
  },

  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },

  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },

  permissions: ['activeTab', 'scripting', 'storage'],

  host_permissions: [
    'https://api.crossref.org/*',
    'https://api.openai.com/*',
    'https://api.anthropic.com/*',
  ],
});
