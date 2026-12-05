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

function assertPast(startsAt, message) {
  if (Date.parse(startsAt) > Date.now()) throw new Error(message);
}

// =========================================================
// デモモード
// =========================================================
const STORAGE_KEY = "hook-sanso-demo-v1";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.hooks) && Array.isArray(saved.events)) return saved;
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
const EVENT_COLUMNS = "id,title,starts_at,ends_at,place_name,description,organizer,url,lat,lng,created_at,event_reports(method,participants,issues,created_at)";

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
    if (error) fail(error, "つぶやきを読み込めませんでした");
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
};

// =========================================================
const impl = isDemo ? demo : remote;
export const listHooks = () => impl.listHooks();
export const addHook = (h) => impl.addHook(h);
export const listEvents = () => impl.listEvents();
export const addEvent = (e) => impl.addEvent(e);
export const addReport = (id, r) => impl.addReport(id, r);
export const addEventWithReport = (e, r) => impl.addEventWithReport(e, r);

// デモデータを最初の状態に戻す（ブラウザのコンソールから hookSansoReset() で実行）
export function resetDemo() {
  localStorage.removeItem(STORAGE_KEY);
}
