// Aggiornamenti dentro l'app Android. Si compila in www/lib/aggiorna.js con "npm run aggiorna".
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const nativo = () => Capacitor.isNativePlatform();
// Da chiamare quando il gioco è partito bene: senza, l'app torna da sola alla versione precedente
export const pronto = async () => { if (nativo()) await CapacitorUpdater.notifyAppReady(); };

// base: indirizzo pubblico del bucket "app"; build: numero della versione in uso
export async function cerca(base, build) {
  if (!nativo()) return null;
  const r = await fetch(`${base}/versione.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) return null;
  const v = await r.json();
  if (!(Number(v.build) > Number(build || 0)) || !/^www-\d+\.zip$/.test(v.www)) return null;
  const { native } = await CapacitorUpdater.current();
  if (Number(v.nativa) > (parseInt(native, 10) || 1)) return { tipo: 'apk', versione: v.versione, url: `${base}/dendo.apk` };
  return {
    tipo: 'web', versione: v.versione,
    // subito=true ricarica il gioco, altrimenti la novità arriva alla prossima apertura
    async installa(subito) {
      const b = await CapacitorUpdater.download({ url: `${base}/${v.www}`, version: String(v.versione), checksum: v.sha256 });
      await (subito() ? CapacitorUpdater.set(b) : CapacitorUpdater.next({ id: b.id }));
    },
  };
}
