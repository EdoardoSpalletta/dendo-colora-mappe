// Copia nel server il calcolo dei punti. map.json va invece caricato nel bucket "dati"
import { copyFileSync } from 'node:fs';
copyFileSync('www/punti.js', 'supabase/functions/partita/punti.js');
