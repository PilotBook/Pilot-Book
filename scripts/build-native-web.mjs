import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('../native-web/', import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ['index.html','app.js','core.js','offline-store.js','i18n.js','manifest.webmanifest','vendor','icons']) {
  await cp(new URL(name, root), new URL(name, out), { recursive: true });
}
console.log('Native web assets prepared in native-web/.');
