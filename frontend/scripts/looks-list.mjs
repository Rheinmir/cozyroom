// Every look with its shelf and the words it is found by, as public/looks/index.json: day-look.py chooses the look of the day from it.
//   node scripts/looks-list.mjs            write it (after adding a look)
//   node scripts/looks-list.mjs --check    only say whether it is still right (fe-static.mjs asks, FE-A27)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), FILE = path.join(ROOT, 'public/looks/index.json')
const { outputFiles } = await build({ stdin: { contents: "export { LOOKS } from './src/shell/themeShelves'", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'error' })
const { LOOKS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const text = '[\n' + LOOKS.map(l => JSON.stringify([l.key, l.name, l.shelf, l.hay.trim()])).join(',\n') + '\n]\n'
if (process.argv[2] === '--check') { if (!fs.existsSync(FILE) || fs.readFileSync(FILE, 'utf8').replace(/\r/g, '') !== text) { console.log('public/looks/index.json is not the list of looks any more: run scripts/looks-list.mjs'); process.exit(1) } }
else { fs.writeFileSync(FILE, text); console.log(LOOKS.length, 'looks') }
