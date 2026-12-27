import { createClient } from "npm:@supabase/supabase-js@2";
import { Errore, gestisci } from "./logica.js";
import { leggiMappa } from "./punti.js";

const chiavi = Deno.env.get("SUPABASE_SECRET_KEYS");
const segreta = (chiavi && JSON.parse(chiavi).default) || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, segreta, { auth: { persistSession: false, autoRefreshToken: false } });

// deno-lint-ignore no-explicit-any
const ok = ({ data, error }: any) => { if (error) throw error; return data; };
const db = {
  oggi: async () => ok(await sb.rpc("oggi")),
  partitaDelGiorno: async (u: string, g: string) => ok(await sb.from("partite").select().eq("utente", u).eq("tipo", "G").eq("giorno", g).maybeSingle()),
  sfida: async (giorno: string, paesi: number[]) => {
    ok(await sb.from("sfide").upsert({ giorno, paesi }, { onConflict: "giorno", ignoreDuplicates: true }));
    return ok(await sb.from("sfide").select("paesi").eq("giorno", giorno).single()).paesi;
  },
  partiteUltimaOra: async (u: string) => {
    const { count, error } = await sb.from("partite").select("id", { count: "exact", head: true }).eq("utente", u).gte("inizio", new Date(Date.now() - 36e5).toISOString());
    if (error) throw error;
    return count ?? 0;
  },
  nuova: async (r: Record<string, unknown>) => ok(await sb.from("partite").insert(r).select().single()),
  trova: async (id: string, u: string) => ok(await sb.from("partite").select().eq("id", id).eq("utente", u).maybeSingle()),
  aggiorna: async (id: string, fatti: number, r: Record<string, unknown>) =>
    ok(await sb.from("partite").update(r).eq("id", id).eq("fatti", fatti).is("fine", null).select("id")).length === 1,
  eliminaUtente: async (u: string) => ok(await sb.auth.admin.deleteUser(u)),
};

// Le mappe stanno in Storage (bucket privato "dati"): restano in memoria 5 minuti, così un aggiornamento arriva da solo
const memoria = new Map<string, { m: ReturnType<typeof leggiMappa>; fino: number }>();
async function scarica(nome: string) {
  const c = memoria.get(nome);
  if (c && c.fino > Date.now()) return c.m;
  const m = leggiMappa(JSON.parse(await ok(await sb.storage.from("dati").download(nome)).text()));
  memoria.set(nome, { m, fino: Date.now() + 3e5 });
  return m;
}
const caricaMappa = async () => ({
  ...await scarica("map.json"),
  // Una mappa che non c'è diventa "tipo_non_valido"
  extra: (id: string) => scarica(`mappe/${id}.json`).catch(() => null),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
    const { data } = await sb.auth.getUser(token);
    if (!data.user) return json({ errore: "non_autenticato" }, 401);
    const testo = await req.text();
    if (testo.length > 600_000) return json({ errore: "disegno_troppo_grande" });
    return json(await gestisci(JSON.parse(testo), data.user.id, db, await caricaMappa()));
  } catch (e) {
    if (e instanceof Errore) return json({ errore: e.message });
    console.error(e);
    return json({ errore: "errore_server" }, 500);
  }
});
