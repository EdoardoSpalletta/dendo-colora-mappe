// Crea la versione in un solo file (senza parte online): node strumenti/claude.mjs cartella
import { build } from 'esbuild';
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = process.argv[2] ?? 'claude'; mkdirSync(out, { recursive: true });
const senza = { name: 'senza-online', setup(b) { b.onLoad({ filter: /config\.js$/ }, () => ({ contents: "export const SUPABASE_URL='';export const SUPABASE_KEY='';" })); } };
const js = (await build({ entryPoints: ['www/gioco.js'], bundle: true, format: 'iife', charset: 'utf8', write: false, target: 'es2022', plugins: [senza] })).outputFiles[0].text;
let h = readFileSync('www/index.html', 'utf8');
h = h.replace(/url\((font\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync('www/' + f).toString('base64')})`)
  .replace(/<link rel="manifest"[^\n]*\n/, '').replace(/<meta name="description"[^>]*>/, '<meta name="claude:search" content="Gioco da browser in italiano e inglese con personaggio in pixel art: Dendo, un pittore col pennellone, colora a memoria la sagoma dei paesi su un mappamondo senza confini. Due epoche, 1444 e oggi, Europa o Mondo, cinque turni, punti per sagoma e colore, atlante per ripassare.">')
  .replace('<script src="lib/supabase.js"></script>\n', '').replace('<script src="lib/aggiorna.js"></script>\n', '')
  .replace('<script type="module" src="gioco.js"></script>', () => '<script>\n' + js.replaceAll('</script', '<\\/script') + '</script>');
writeFileSync(out + '/index.html', h); copyFileSync('www/map.json', out + '/map.json'); copyFileSync('www/acque.json', out + '/acque.json'); cpSync('www/mappe', out + '/mappe', { recursive: true });
