// Copia a lógica de planos do app para as Cloud Functions (uma única fonte da verdade).
// Reescreve os imports `@/…` para caminhos relativos ESM.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const out = path.resolve(import.meta.dirname, '..', 'src', 'shared');
const files = [
  'src/types.ts',
  'src/data/bible365.ts',
  'src/data/challenges.ts',
  'src/lib/dates.ts',
  'src/lib/holidays.ts',
  'src/lib/schedule.ts',
  'src/lib/planner.ts',
  'src/lib/parse-task.ts',
  'src/lib/assistant/drafts.ts',
];

mkdirSync(out, { recursive: true });
for (const f of files) {
  const src = readFileSync(path.join(root, f), 'utf8')
    .replace(/from '@\/types'/g, "from './types.js'")
    .replace(/from '@\/(?:lib\/assistant|lib|data)\/([\w-]+)'/g, "from './$1.js'")
    .replace(/from '\.\/bible365'/g, "from './bible365.js'");
  writeFileSync(path.join(out, path.basename(f)), `// GERADO por scripts/sync-shared.mjs a partir de ${f} — não edite aqui.\n${src}`);
}
console.log(`sync-shared: ${files.length} arquivos`);
