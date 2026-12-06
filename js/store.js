// データの読み書き。
// config.js に Supabase の接続情報があれば Supabase、なければデモモード（ダミーデータ＋localStorage）。
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { createDummyData } from "./dummy-data.js";

export const isDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY;

// ---------- 入力チェック（Supabase 側でも同じ制約を付けている） ----------
function cleanText(value, max) {
  const s = String(value ?? "").trim();
  return s.length > max ? s.slice(0, max) : s;
}

function cleanHook({ name, meaning, lat, lng }) {
  const n = cleanText(name, 30);
  if (!n) throw new Error("名前を入力してください");
  return { name: n, meaning: cleanText(meaning, 100), lat, lng };
}

function cleanEvent(e) {
  const title = cleanText(e.title, 60);
  if (!title) throw new Error("イベント名を入力してください");
  if (!e.starts_at || isNaN(Date.parse(e.starts_at))) throw new Error("開始日時を入力してください");
  if (e.ends_at && Date.parse(e.ends_at) < Date.parse(e.starts_at)) {
    throw new Error("終わりの時間は開始より後にしてください");
  }
  return {
    title,
    starts_at: new Date(e.starts_at).toISOString(),
    ends_at: e.ends_at ? new Date(e.ends_at).toISOString() : null,
    place_name: cleanText(e.place_name, 60),
    description: cleanText(e.description, 500),
    organizer: cleanText(e.organizer, 60),
    url: /^https?:\/\//.test(e.url || "") ? cleanText(e.url, 300) : "",
    lat: e.lat,
    lng: e.lng,
  };
}

function cleanReport(r) {
  const method = cleanText(r.method, 800);
  const issues = cleanText(r.issues, 800);
  if (!method) throw new Error("「どんなふうにやった？」を入力してください");
  if (!issues) throw new Error("「名前を付けて、何が見えてきた？」を入力してください");
  const p = r.participants === "" || r.participants == null ? null : Number(r.participants);
  if (p !== null && (!Number.isInteger(p) || p < 1 || p > 9999)) throw new Error("参加人数は1以上の数字で入力してください");
  return { method, issues, participants: p };
}

function cleanOsettai(o) {
  const name = cleanText(o.name, 40);
  const content = cleanText(o.content, 200);
  if (!name) throw new Error("お店・団体の名前を入力してください");
  if (!content) throw new Error("お接待の内容を入力してください");
  return {
    name,
    content,
    hours: cleanText(o.hours, 60),
    url: /^https?:\/\//.test(o.url || "") ? cleanText(o.url, 300) : "",
    lat: o.lat,
    lng: o.lng,
  };
}

function assertPast(startsAt, message) {
  if (Date.parse(startsAt) > Date.now()) throw new Error(message);
}

// ---------- 顔マーク ----------
export const REACTION_KINDS = ["omoshiroi", "hokkori", "fushigi", "hiyatto"];

function cleanKind(kind) {
  if (kind == null) return null;
  if (!REACTION_KINDS.includes(kind)) throw new Error("顔の種類が正しくありません");
  return kind;
}

// ブラウザごとの見分け用ID（ログインがないので、これで「1人1つ」を見分ける）
const CLIENT_KEY = "hook-sanso-client-id";
const MINE_KEY = "hook-sanso-my-reactions";

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function clientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = uuid();
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

// 自分が付けた顔 { hookId: kind }
export function myReactions() {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveMine(hookId, kind) {
  const mine = myReactions();
  if (kind) mine[hookId] = kind;
  else delete mine[hookId];
  localStorage.setItem(MINE_KEY, JSON.stringify(mine));
}

// 集計 [{ hook_id, kind, n, last_at }] を { hookId: { kind: { n, last } } } にまとめる
function toSummary(rows) {
  const out = {};
  for (const r of rows) {
    (out[r.hook_id] ||= {})[r.kind] = { n: Number(r.n), last: r.last_at };
  }
  return out;
}

const REACT_FAILED = "付けられませんでした。時間をおいてもう一度お試しください。";

// =========================================================
// デモモード
// =========================================================
const STORAGE_KEY = "hook-sanso-demo-v1";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.hooks) && Array.isArray(saved.events)) {
      // お接待は後から追加したので、前のデモデータにはダミーのお接待を足す
      if (!Array.isArray(saved.osettai)) {
        saved.osettai = createDummyData().osettai;
        save(saved);
      }
      return saved;
    }
  } catch {
    /* 壊れていたら作り直す */
  }
  const data = createDummyData();
  save(data);
  return data;
}

function save(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
}

const now = () => new Date().toISOString();

const demo = {
  async listHooks() {
    return load().hooks;
  },
  async addHook(h) {
    const data = load();
    const hook = { id: newId(), ...cleanHook(h), created_at: now() };
    data.hooks.push(hook);
    save(data);
    return hook;
  },
  async listEvents() {
    return load().events;
  },
  async addEvent(e) {
    const data = load();
    const ev = { id: newId(), ...cleanEvent(e), created_at: now(), report: null };
    data.events.push(ev);
    save(data);
    return ev;
  },
  async addReport(eventId, r) {
    const data = load();
    const ev = data.events.find((x) => x.id === eventId);
    if (!ev) throw new Error("イベントが見つかりません");
    assertPast(ev.starts_at, "まだ開催前のイベントです");
    if (ev.report) throw new Error("このイベントにはすでに報告があります");
    ev.report = { ...cleanReport(r), created_at: now() };
    save(data);
    return ev;
  },
  async addEventWithReport(e, r) {
    const ev = { id: newId(), ...cleanEvent(e), created_at: now(), report: null };
    assertPast(ev.starts_at, "開催日は今日より前の日時にしてください");
    ev.report = { ...cleanReport(r), created_at: now() };
    const data = load();
    data.events.push(ev);
    save(data);
    return ev;
  },
  async listReactions() {
    const counts = {};
    for (const r of load().reactions || []) {
      const key = `${r.hook_id}\n${r.kind}`;
      const c = (counts[key] ||= { hook_id: r.hook_id, kind: r.kind, n: 0, last_at: r.updated_at });
      c.n += 1;
      if (r.updated_at > c.last_at) c.last_at = r.updated_at;
    }
    return toSummary(Object.values(counts));
  },
  async setReaction(hookId, kind) {
    const data = load();
    const me = clientId();
    data.reactions = (data.reactions || []).filter((r) => !(r.hook_id === hookId && r.client_id === me));
    if (kind) data.reactions.push({ hook_id: hookId, client_id: me, kind, updated_at: now() });
    save(data);
  },
  async listOsettai() {
    return load().osettai;
  },
  async addOsettai(o) {
    const data = load();
    const item = { id: newId(), ...cleanOsettai(o), created_at: now() };
    data.osettai.push(item);
    save(data);
    return item;
  },
  async deleteOsettai(id) {
    const data = load();
    data.osettai = data.osettai.filter((x) => x.id !== id);
    save(data);
  },
};

// =========================================================
// Supabase
// =========================================================
let clientPromise = null;
function client() {
  if (!clientPromise) {
    clientPromise = import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm")
      .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      }));
  }
  return clientPromise;
}

// Supabase のエラーを、画面に出せる日本語にする
function fail(error, fallback) {
  console.error(error);
  if (error?.code === "23505") throw new Error("このイベントにはすでに報告があります");
  if (error?.message?.includes("まだ開催前")) throw new Error("まだ開催前のイベントです");
  throw new Error(fallback);
}

const POST_FAILED = "投稿できませんでした。時間をおいてもう一度お試しください。";
const OSETTAI_COLUMNS = "id,name,content,hours,url,lat,lng,created_at";
const EVENT_COLUMNS ="id,title,starts_at,ends_at,place_name,description,organizer,url,lat,lng,created_at,event_reports(method,participants,issues,created_at)";

function toEvent(row) {
  const r = Array.isArray(row.event_reports) ? row.event_reports[0] : row.event_reports;
  const { event_reports, ...ev } = row;
  return { ...ev, report: r || null };
}

async function fetchEvent(sb, id) {
  const { data, error } = await sb.from("events").select(EVENT_COLUMNS).eq("id", id).single();
  if (error) fail(error, "読み込みに失敗しました");
  return toEvent(data);
}

const remote = {
  async listHooks() {
    const sb = await client();
    const { data, error } = await sb.from("hooks").select("id,name,meaning,lat,lng,created_at").order("created_at");
    if (error) fail(error, "シェアを読み込めませんでした");
    return data;
  },
  async addHook(h) {
    const sb = await client();
    const { data, error } = await sb.from("hooks").insert(cleanHook(h)).select("id,name,meaning,lat,lng,created_at").single();
    if (error) fail(error, POST_FAILED);
    return data;
  },
  async listEvents() {
    const sb = await client();
    const { data, error } = await sb.from("events").select(EVENT_COLUMNS).order("starts_at");
    if (error) fail(error, "イベントを読み込めませんでした");
    return data.map(toEvent);
  },
  async addEvent(e) {
    const sb = await client();
    const { data, error } = await sb.from("events").insert(cleanEvent(e)).select(EVENT_COLUMNS).single();
    if (error) fail(error, POST_FAILED);
    return toEvent(data);
  },
  async addReport(eventId, r) {
    const sb = await client();
    const { error } = await sb.from("event_reports").insert({ event_id: eventId, ...cleanReport(r) });
    if (error) fail(error, POST_FAILED);
    return fetchEvent(sb, eventId);
  },
  async addEventWithReport(e, r) {
    // 先に両方チェックしてから送る（途中で失敗して、報告のないイベントだけ残るのを防ぐ）
    const ev = cleanEvent(e);
    const report = cleanReport(r);
    assertPast(ev.starts_at, "開催日は今日より前の日時にしてください");
    const sb = await client();
    const { data, error } = await sb.from("events").insert(ev).select("id").single();
    if (error) fail(error, POST_FAILED);
    const res = await sb.from("event_reports").insert({ event_id: data.id, ...report });
    if (res.error) fail(res.error, POST_FAILED);
    return fetchEvent(sb, data.id);
  },
  async listReactions() {
    const sb = await client();
    const { data, error } = await sb.rpc("reaction_counts");
    // 顔マークが読めなくても地図は使えるようにする（SQLを入れる前など）
    if (error) {
      console.warn("顔マークを読み込めませんでした", error);
      return {};
    }
    return toSummary(data);
  },
  async setReaction(hookId, kind) {
    const sb = await client();
    const { error } = await sb.rpc("set_reaction", { p_hook_id: hookId, p_client_id: clientId(), p_kind: kind });
    if (error) fail(error, REACT_FAILED);
  },
  async listOsettai() {
    const sb = await client();
    const { data, error } = await sb.from("osettai").select(OSETTAI_COLUMNS).order("created_at");
    // お接待が読めなくても地図は使えるようにする（SQLを入れる前など）
    if (error) {
      console.warn("お接待を読み込めませんでした", error);
      return [];
    }
    return data;
  },
  async addOsettai(o) {
    const sb = await client();
    const { data, error } = await sb.from("osettai").insert(cleanOsettai(o)).select(OSETTAI_COLUMNS).single();
    if (error) fail(error, POST_FAILED);
    return data;
  },
  async deleteOsettai(id) {
    const sb = await client();
    const { error } = await sb.from("osettai").delete().eq("id", id);
    if (error) fail(error, "消せませんでした。時間をおいてもう一度お試しください。");
  },
};

// =========================================================
const impl = isDemo ? demo : remote;
export const listHooks = () => impl.listHooks();
export const addHook = (h) => impl.addHook(h);
export const listEvents = () => impl.listEvents();
export const addEvent = (e) => impl.addEvent(e);
export const addReport = (id, r) => impl.addReport(id, r);
export const addEventWithReport = (e, r) => impl.addEventWithReport(e, r);
export const listReactions = () => impl.listReactions();
export const listOsettai = () => impl.listOsettai();
export const addOsettai = (o) => impl.addOsettai(o);
export const deleteOsettai = (id) => impl.deleteOsettai(id);

// 顔マークを付ける・付け替える・取り消す（kind が null なら取り消し）
export async function setReaction(hookId, kind) {
  const k = cleanKind(kind);
  await impl.setReaction(hookId, k);
  saveMine(hookId, k);
}

// デモデータを最初の状態に戻す（ブラウザのコンソールから hookSansoReset() で実行）
export function resetDemo() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(MINE_KEY);
}
