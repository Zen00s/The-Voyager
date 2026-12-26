// Lädt die Spielskripte mit dem API-Nachbau statt der echten Schnittstelle.
import fs from 'fs';
export async function load() {
  const dir = `build/.scripts${process.pid}/`; fs.mkdirSync(dir);
  try { for (const f of fs.readdirSync('VoyagerBP/scripts').filter(f => f !== 'story.js').map(f => f.slice(0, -3))) fs.writeFileSync(dir + f + '.mjs', fs.readFileSync(`VoyagerBP/scripts/${f}.js`, 'utf8').replace('import "./story.js";', '').replace('"@minecraft/server"', '"../mock.mjs"').replace('"@minecraft/server-ui"', '"../mock.mjs"').replace(/"\.\/(\w+)\.js"/g, '"./$1.mjs"')); await import(`./.scripts${process.pid}/main.mjs`); const lib = await import(`./.scripts${process.pid}/lib.mjs`); globalThis.voyagerLib = () => lib; } finally { fs.rmSync(dir, { recursive: true }); }
}
