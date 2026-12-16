// EGOX Operations v17 · Edge Function egox-ops (Supabase, project worldsense-os).
// Deploy with "Verify JWT" off: every route checks the caller itself.
//   POST admin/member {email, name?, role?, password?} — owner only: create or update the
//        login (admin API, email confirmed) and open access in egox_ops_members.
//   POST admin/remove {email} — owner only: close access (the auth account stays).
//   GET  status — connector status for the page (Telegram comes in a later step).
// Secrets are the platform defaults: SUPABASE_URL and the project's service and anon keys.

// Projects on the new API keys also expose SUPABASE_SECRET_KEYS / SUPABASE_PUBLISHABLE_KEYS
// (JSON maps); those keys are not JWTs and go only in the apikey header.
const keyFrom = (legacy: string, map: string) => {
  const v = Deno.env.get(legacy);
  if (v) return v;
  try { const m = JSON.parse(Deno.env.get(map) ?? "{}"); return String(m.default ?? Object.values(m)[0] ?? ""); } catch { return ""; }
};
const URL_ = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = keyFrom("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
const ANON = keyFrom("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
const keyHeaders = (key: string): Record<string, string> =>
  key.startsWith("sb_") ? { apikey: key } : { apikey: key, Authorization: "Bearer " + key };
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

import initSqlJs from "npm:sql.js@1.10.3";

class Fail extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function api(path: string, init: RequestInit = {}, key = SERVICE) {
  const res = await fetch(URL_ + path, {
    ...init,
    headers: { ...keyHeaders(key), "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function caller(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) throw new Fail(401, "Войдите в EGOX Operations.");
  const user = await fetch(URL_ + "/auth/v1/user", { headers: { apikey: req.headers.get("apikey") || ANON, Authorization: auth } });
  if (user.status !== 200) throw new Fail(401, "Сеанс истёк. Войдите ещё раз.");
  const email = String((await user.json())?.email ?? "").toLowerCase();
  const m = await api("/rest/v1/egox_ops_members?select=email,role&email=eq." + encodeURIComponent(email));
  const row = Array.isArray(m.data) ? m.data[0] : null;
  if (!row) throw new Fail(403, "У этой учётной записи нет доступа к EGOX Operations.");
  return { email, role: row.role as string };
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function userId(email: string): Promise<string | null> {
  const r = await api("/rest/v1/rpc/egox_ops_admin_user", { method: "POST", body: JSON.stringify({ p_email: email }) });
  if (r.status !== 200) throw new Fail(502, "Не удалось проверить учётную запись.");
  return r.data || null;
}

async function member(body: any, me: { email: string; role: string }) {
  if (me.role !== "owner") throw new Fail(403, "Доступ выдают только владельцы.");
  const email = String(body?.email ?? "").trim().toLowerCase();
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const role = body?.role === "owner" ? "owner" : "member";
  const password = body?.password === undefined ? "" : String(body.password);
  if (!EMAIL.test(email) || email.length > 200) throw new Fail(400, "Проверьте почту.");
  if (password && (password.length < 8 || password.length > 72)) throw new Fail(400, "Пароль — от 8 до 72 символов.");
  if (email === me.email && role !== "owner") throw new Fail(400, "Нельзя снять с себя роль владельца.");
  let id = await userId(email), created = false, passwordSet = false;
  if (!id) {
    if (!password) throw new Fail(400, "Для новой учётной записи задайте пароль.");
    const r = await api("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }) });
    if (r.status !== 200 && r.status !== 201) throw new Fail(502, "Supabase не создал учётную запись: " + (r.data?.msg || r.data?.message || r.status));
    id = r.data?.id; created = true; passwordSet = true;
  } else if (password) {
    const r = await api("/auth/v1/admin/users/" + id, { method: "PUT", body: JSON.stringify({ password, email_confirm: true }) });
    if (r.status !== 200) throw new Fail(502, "Supabase не обновил пароль: " + (r.data?.msg || r.data?.message || r.status));
    passwordSet = true;
  }
  const up = await api("/rest/v1/egox_ops_members?on_conflict=email", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ email, name, role }),
  });
  if (up.status >= 300) throw new Fail(502, "Не удалось записать доступ.");
  return { email, role, created, passwordSet };
}

async function remove(body: any, me: { email: string; role: string }) {
  if (me.role !== "owner") throw new Fail(403, "Закрывать доступ могут только владельцы.");
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (email === me.email) throw new Fail(400, "Нельзя закрыть доступ самому себе.");
  const owners = await api("/rest/v1/egox_ops_members?select=email&role=eq.owner");
  const list = Array.isArray(owners.data) ? owners.data.map((x: any) => x.email) : [];
  if (list.includes(email) && list.length <= 1) throw new Fail(400, "Должен остаться хотя бы один владелец.");
  const r = await api("/rest/v1/egox_ops_members?email=eq." + encodeURIComponent(email), { method: "DELETE", headers: { Prefer: "return=minimal" } });
  if (r.status >= 300) throw new Fail(502, "Не удалось закрыть доступ.");
  return { removed: email };
}

// The field bot keeps its state as one gzip-compressed SQLite file in
// egox_fieldbot_state. Owners read it here; the bot itself is not touched.
let sqlReady: Promise<any> | null = null;
function sqlJs() {
  sqlReady ??= fetch("https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/sql-wasm.wasm")
    .then((r) => { if (!r.ok) throw new Fail(502, "Не удалось загрузить SQLite."); return r.arrayBuffer(); })
    .then((wasmBinary) => initSqlJs({ wasmBinary }));
  return sqlReady;
}
async function botDb() {
  const r = await api("/rest/v1/egox_fieldbot_state?select=data,updated_at,info&limit=1");
  const row = Array.isArray(r.data) ? r.data[0] : null;
  if (!row?.data) throw new Fail(404, "Состояние бота не найдено.");
  const bin = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
  const raw = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const SQL = await sqlJs();
  return { db: new SQL.Database(raw), at: row.updated_at as string, info: row.info ?? {} };
}
const rows = (db: any, sql: string, params: unknown[] = []) => {
  const st = db.prepare(sql); st.bind(params); const out: any[] = [];
  while (st.step()) out.push(st.getAsObject());
  st.free(); return out;
};
async function botSchema(me: { role: string }) {
  if (me.role !== "owner") throw new Fail(403, "Только для владельцев.");
  const { db, at, info } = await botDb();
  try {
    const tables = rows(db, "select name from sqlite_master where type='table' order by name").map((t) => {
      const name = String(t.name).replace(/"/g, "");
      const cols = rows(db, `pragma table_info("${name}")`).map((c) => c.name + ":" + (c.type || "?"));
      const n = rows(db, `select count(*) n from "${name}"`)[0]?.n ?? 0;
      return { name, n, cols };
    });
    return { at, version: info.version ?? "", tables };
  } finally { db.close(); }
}

// Site-days from the bot: plan, launch, devices, hours by time, card volume
// and the leader's typed fact. Read-only; mapping to WorldSense points is done
// in the page by the owner.
async function botDays(me: { role: string }, q: URLSearchParams) {
  if (me.role !== "owner") throw new Fail(403, "Только для владельцев.");
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const from = /^\d{4}-\d\d-\d\d$/.test(q.get("from") ?? "") ? q.get("from")! : day(new Date(Date.now() - 14 * 864e5));
  const { db, at, info } = await botDb();
  try {
    const cards = new Map(rows(db, "select site_id, count(*) n, round(sum(used), 2) gb from cards group by site_id").map((c) => [c.site_id, c]));
    const facts = new Map(rows(db, "select key, value from settings where key like 'fact:%'").map((f) => [String(f.key).slice(5), f.value]));
    const list = rows(db, `select s.id, s.day, s.name, s.plan_site, s.plan_time, s.plan_devices, s.plan_hours, s.devices, s.max_devices,
      s.status, s.arrived, s.started, s.ended, s.collected, s.confirmed, s.vol_gb, s.vol_h, u.name as operator
      from sites s left join users u on u.tg_id = s.uid where s.day >= ? order by s.day, s.name`, [from])
      .map((s) => ({ ...s, cards: cards.get(s.id)?.n ?? 0, cardsGb: cards.get(s.id)?.gb ?? 0, fact: facts.get(String(s.id)) ?? null }));
    const users = rows(db, "select name, role, status, op_no, lang from users order by op_no");
    return { at, version: info.version ?? "", from, rows: list, users };
  } finally { db.close(); }
}

const idle = {
  service: "egox-operations-v17", connected: false, workspace: "", channels: [], days: 7, lastSync: 0, errors: [], pending: 0,
  busy: false, retryAfter: 0, llm: false, model: "", models: {}, modelError: "", gmail: false, gmailEmail: "", gmailPending: false,
  gmailError: "", telegram: false, telegramBot: "", telegramPaired: [], telegramLastSync: 0, telegramError: "", telegramPending: 0, telegramQueue: 0,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const path = new URL(req.url).pathname.replace(/^.*?\/egox-ops\/?/, "");
  try {
    if (!URL_ || !SERVICE) throw new Fail(500, "Функция не настроена.");
    const me = await caller(req);
    const body = req.method === "POST" ? await req.json().catch(() => { throw new Fail(400, "Ожидается JSON."); }) : null;
    if (req.method === "GET" && path === "status") return json(200, idle);
    if (req.method === "GET" && path === "bot/days") return json(200, await botDays(me, new URL(req.url).searchParams));
    if (req.method === "GET" && path === "bot/schema") return json(200, await botSchema(me));
    if (req.method === "POST" && path === "admin/member") return json(200, await member(body, me));
    if (req.method === "POST" && path === "admin/remove") return json(200, await remove(body, me));
    throw new Fail(404, "Метод не найден.");
  } catch (e) {
    if (e instanceof Fail) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: "Ошибка функции EGOX." });
  }
});
