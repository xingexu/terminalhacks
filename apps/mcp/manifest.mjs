import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const loopbackHosts = ['127.0.0.1', 'localhost', '[::1]'];

export function integrationManifest(origin = 'http://127.0.0.1:4173') {
  const api = new URL(origin);
  const loopback = loopbackHosts.includes(api.hostname);
  if (api.username || api.password || !(api.protocol === 'https:' || (loopback && api.protocol === 'http:'))) {
    throw new Error('Use an HTTPS API origin or loopback HTTP.');
  }
  const tools = JSON.parse(readFileSync(new URL('../../packages/contracts/mcp-tools.json', import.meta.url))).tools;
  const confirmations = {
    research_place: ['Research this place on Wikipedia?', 'Send the memory place name or approximate coordinates to Wikipedia. Photos and conversation stay private. Results are background context, not proof of your memory.'],
    confirm_change: ['Confirm the reviewed change?', 'Apply the Everwhere preview you just reviewed. Expired or changed previews must be reviewed again.'],
    create_memory: ['Create this memory?', 'Create and select a new private memory with the title and place you provided. You can add photos from your connected folder next.'],
    import_local_media: ['Upload these connected-folder photos?', 'Copy the selected files from the connected folder. If adding to a named memory was requested, also attach them to that memory; otherwise keep them in the review inbox. Embedded GPS is kept only when explicitly authorized.']
  };
  return {
    schemaVersion: 1,
    id: 'com.everwhere.memories',
    version: '0.6.0',
    name: 'Everwhere',
    summary: 'Create memories, import connected-folder photos, and revisit places by voice.',
    asr: { vocabulary: ['Everwhere', 'Mont-Tremblant', 'My Memories', 'Shared Memories'] },
    publisher: { id: 'everwhere', name: 'Everwhere' },
    repository: 'https://github.com/xingexu/terminalhacks',
    runtime: { kind: 'local-mcp', command: 'node', args: ['apps/mcp/index.mjs'] },
    permissions: [{ kind: 'network', domains: loopback ? loopbackHosts : [api.hostname] }],
    auth: { kind: 'apiKey', fields: [{ key: 'EVERWHERE_PAIRING_TOKEN', label: 'Pairing token from Everwhere → VoiceOS', secret: true, required: true }] },
    preferences: [
      { name: 'EVERWHERE_API', title: 'API origin', type: 'text', default: api.origin, description: 'The address of your running Everwhere server.' },
      { name: 'EVERWHERE_PROJECT', title: 'Project ID', type: 'text', required: true, description: 'Copy the project ID from Everwhere → VoiceOS.' }
    ],
    tools: tools.map(tool => confirmations[tool.name] ? {
      ...tool,
      confirmation: {
        schemaVersion: 1,
        root: {
          type: 'card', title: confirmations[tool.name][0],
          children: [{ type: 'text', text: confirmations[tool.name][1] }],
          footer: [{ type: 'actions', items: [
            { label: 'Cancel', role: 'cancel' },
            { label: 'Confirm change', role: 'confirm', color: 'accent' }
          ] }]
        }
      }
    } : tool)
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('../../voiceos.integration.json', import.meta.url), JSON.stringify(integrationManifest(), null, 2) + '\n');
}
