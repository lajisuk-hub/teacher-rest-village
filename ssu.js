// 숭실 토론 모드 — 주소에 ?ssu=1 이 있을 때만 켜진다.
// 실습 앱(ssu-character-hunt)의 토론방 t1~t4 와 같은 표(suseong_hub_content)에 글·머문 시간을 남긴다.
//   글     : sch-m-<방>-<시각36진수 9자리>-<난수5>   data { sid, name, kind:'text', text, room, at, src:'3d' }
//   머문시간: sch-v-<학번_이름 hex>-<방>-<들어온 시각36진수>  data { sid, name, room, enterAt, lastAt, src:'3d' }
import { createClient } from '@supabase/supabase-js';

// ═══════════════════════════════════════════════════════════════════
// ★ 토론방 설정 — 질문을 바꾸려면 여기만 고치면 됩니다.
//   key  : 실습 앱의 방 번호(바꾸지 말 것)
//   scene: 3D 마을의 방(서류방 desk · 수다방 chat · 교구 만들기 craft · 간식방 snack)
//   ※ 실습 앱 ssu-character-hunt 의 lib/content.js TALKS 질문과 똑같이 맞춰 주세요.
// ═══════════════════════════════════════════════════════════════════
export const SSU_ROOMS = [
  { key: 't1', scene: 'desk', label: '토론방 ①', icon: '🤖',
    question: '인공지능과 함께하면서 도움이 되나요, 더 힘들어지나요? 그 이유는요?' },
  { key: 't2', scene: 'chat', label: '토론방 ②', icon: '💼',
    question: '앞으로의 직업에는 어떤 변화가 있을까요? 왜 그렇게 생각하나요?' },
  { key: 't3', scene: 'craft', label: '토론방 ③', icon: '🌱',
    question: '우리와 함께하는 아이들의 20년 뒤에는 무엇이 달라져 있을까요? 그리고 달라지지 않는 것은 무엇일까요?' },
  { key: 't4', scene: 'snack', label: '토론방 ④', icon: '💛',
    question: '예전이나 지금이나 앞으로나, 변하지 않는 중요한 것은 무엇일까요?' },
];
export const APP_URL = 'https://ssu-character-hunt.vercel.app';
// ═══════════════════════════════════════════════════════════════════

const SUPABASE_URL = 'https://pgywpdodatjfpivxmymn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FeO3LdfFBB6KEwblcZPa2w_sW9dVuUg';
const TABLE = 'suseong_hub_content';
const WHO_KEY = 'ssu-practice-who';
const TEXT_MAX = 500;
const POLL_MS = 3000;
const VISIT_MS = 30000;

const params = new URLSearchParams(location.search);
export const SSU_ON = params.get('ssu') === '1';

export const cleanSid = (s) => String(s || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 15);
export const cleanName = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 20);
const hex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const roomByKey = (k) => SSU_ROOMS.find((r) => r.key === k);
export const roomByScene = (s) => SSU_ROOMS.find((r) => r.scene === s);
export const shortText = (t, n = 12) => (t.length > n ? t.slice(0, n) + '…' : t);
const $ = (id) => document.getElementById(id);

// ───────── 누구인지(주소 → 이 기기에 기억된 값 순서)
function readWho() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(WHO_KEY) || '{}') || {}; } catch { /* 무시 */ }
  const sid = cleanSid(params.get('sid')) || cleanSid(saved.sid);
  const name = cleanName(params.get('name')) || cleanName(saved.name);
  return { sid, name };
}
export const who = readWho();
const urlRoom = roomByKey(params.get('room'));
// 주소에 학번·이름·방이 모두 있으면 첫 화면 없이 곧장 들어간다
export const directEntry = !!(SSU_ON && who.sid && who.name && urlRoom);
function rememberWho() {
  try { localStorage.setItem(WHO_KEY, JSON.stringify({ sid: who.sid, name: who.name })); } catch { /* 무시 */ }
}
if (SSU_ON && cleanSid(params.get('sid')) && cleanName(params.get('name'))) rememberWho();

let sb = null;
const db = () => (sb ||= createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 20 } } }));
export const client = db; // app.js 의 실시간 중계도 같은 연결을 같이 씀

// ───────── 첫 화면 꾸미기(학번·이름·방 고르기)
let pickedKey = urlRoom?.key || SSU_ROOMS[0].key;
export function setupWelcome() {
  document.title = '숭실 토론방 · 3D 토론 마을';
  document.body.classList.add('ssu');
  const brand = document.querySelector('.brand');
  brand.querySelector('.logo').textContent = '🎓';
  brand.querySelector('b').textContent = '숭실 토론방';
  brand.querySelector('small').textContent = 'SOONGSIL DISCUSSION VILLAGE';

  // 실습 앱으로 돌아가기
  const back = document.createElement('a');
  back.className = 'pill back'; back.href = APP_URL; back.textContent = '← 실습 앱으로';
  document.querySelector('.top-right').prepend(back);

  const card = $('welcome').querySelector('.card');
  card.querySelector('.eyebrow').textContent = 'SOONGSIL · 3D DISCUSSION';
  card.querySelector('h2').innerHTML = '토론방에 오신 걸 환영해요 <span>🎓</span>';
  card.querySelector('.lead').innerHTML = '여기서 나눈 이야기는 실습 앱 토론방에도<br>그대로 함께 남아요.';
  const form = document.createElement('div');
  form.className = 'ssu-who';
  form.innerHTML = `
    <label>학번<input id="ssuSid" inputmode="numeric" maxlength="15" placeholder="예) 20251234" value="${esc(who.sid)}"></label>
    <label>이름<input id="ssuName" maxlength="20" placeholder="예) 홍길동" value="${esc(who.name)}"></label>`;
  card.querySelector('.lead').after(form);
  const pick = document.createElement('div');
  pick.className = 'ssu-pick';
  pick.innerHTML = `<p class="ssu-pick-h">들어갈 토론방을 골라 주세요</p>` + SSU_ROOMS.map((r) =>
    `<button type="button" data-key="${r.key}"><b>${r.icon} ${esc(r.label)}</b><span>${esc(r.question)}</span></button>`).join('');
  card.querySelector('.aprons').after(pick);
  const paint = () => { for (const b of pick.querySelectorAll('button')) b.classList.toggle('on', b.dataset.key === pickedKey); };
  for (const b of pick.querySelectorAll('button')) b.onclick = () => { pickedKey = b.dataset.key; paint(); };
  paint();
  card.querySelector('.note').textContent = '캐릭터와 토론방을 고른 뒤 아래 단추를 눌러 주세요.';
  $('goBtn').textContent = '토론방 들어가기';
  const err = document.createElement('p');
  err.className = 'ssu-err'; err.id = 'ssuErr'; err.hidden = true;
  $('goBtn').before(err);
}

// 들어가기 단추를 눌렀을 때: 학번·이름 확인 → { name, scene } 또는 null
export function readEntry() {
  if (directEntry) return { name: who.name, scene: urlRoom.scene };
  const sid = cleanSid($('ssuSid').value), name = cleanName($('ssuName').value);
  const err = $('ssuErr');
  if (!sid || !name) {
    err.textContent = !sid ? '학번을 적어 주세요 (숫자·영문만).' : '이름을 적어 주세요.';
    err.hidden = false;
    return null;
  }
  err.hidden = true;
  who.sid = sid; who.name = name;
  rememberWho();
  return { name, scene: roomByKey(pickedKey).scene };
}
// 캐릭터만 바꾸러 첫 화면을 다시 열 때는 학번·방 고르기를 숨긴다
export function welcomeForCharOnly() {
  $('welcome').querySelector('.ssu-who').hidden = true;
  $('welcome').querySelector('.ssu-pick').hidden = true;
}

// ───────── 이야기 창(질문 카드 + 글 목록 + 쓰기)
let onSpeak = () => {};
export function setupPanel(speak) {
  onSpeak = speak;
  const q = document.createElement('div');
  q.className = 'ssu-q hud'; q.id = 'ssuQ'; q.hidden = true;
  q.innerHTML = `<small id="ssuQLabel"></small><p id="ssuQText"></p>`;
  document.body.appendChild(q);

  const p = document.createElement('section');
  p.className = 'ssu-panel hud'; p.id = 'ssuPanel'; p.hidden = true;
  p.innerHTML = `
    <header id="ssuHead">
      <div><b>💬 이야기 나누기</b><small id="ssuStat">불러오는 중…</small></div>
      <button type="button" id="ssuFold" title="접기·펴기">접기</button>
    </header>
    <div class="ssu-list" id="ssuList"><p class="ssu-empty">불러오는 중…</p></div>
    <form id="ssuForm" autocomplete="off">
      <textarea id="ssuText" maxlength="${TEXT_MAX}" rows="2" placeholder="생각을 문장으로 적어 주세요 (실습 앱에도 남아요)"></textarea>
      <div class="ssu-send"><span id="ssuCount">0/${TEXT_MAX}</span><button id="ssuSend">보내기</button></div>
    </form>`;
  document.body.appendChild(p);

  const fold = () => {
    const f = p.classList.toggle('folded');
    $('ssuFold').textContent = f ? '펴기' : '접기';
    if (!f) scrollBottom(true);
    dispatchEvent(new Event('resize')); // 3D 장면 위치 다시 맞추기
  };
  $('ssuFold').onclick = fold;
  $('ssuText').addEventListener('input', () => ($('ssuCount').textContent = `${$('ssuText').value.length}/${TEXT_MAX}`));
  $('ssuText').addEventListener('keydown', (e) => {
    // 컴퓨터에서는 Enter 로 보내기, Shift+Enter 는 줄바꿈 (한글 조합 중에는 무시)
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); $('ssuForm').requestSubmit(); }
  });
  $('ssuForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('ssuText').value.trim().slice(0, TEXT_MAX);
    if (!text || !room) return;
    $('ssuSend').disabled = true;
    try {
      await postText(text);
      $('ssuText').value = ''; $('ssuCount').textContent = `0/${TEXT_MAX}`;
      onSpeak(text);
    } catch (err) {
      console.warn(err);
      alert('글을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally { $('ssuSend').disabled = false; }
  });
}

// ───────── 글 저장·불러오기
let room = null;          // 지금 있는 방의 key (t1~t4)
let msgs = new Map();     // id -> 글
let pollTimer = 0, pollBusy = false, fullAt = 0;

async function fetchAll(prefix, gtId) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from(TABLE).select('id,data').like('id', `${prefix}%`);
    if (gtId) q = q.gt('id', gtId);
    const { data, error } = await q.order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...data);
    if (data.length < 1000) break;
  }
  return all;
}

async function postText(text) {
  const at = Date.now();
  const id = `sch-m-${room}-${at.toString(36).padStart(9, '0')}-${Math.random().toString(36).slice(2, 7)}`;
  const data = { sid: who.sid, name: who.name, kind: 'text', text, room, at, src: '3d' };
  const { error } = await db().from(TABLE).upsert({ id, data });
  if (error) throw new Error(error.message);
  msgs.set(id, { id, ...data });
  render(true);
}

// 3초마다: 최근 2분 안쪽부터 새 글만 / 30초마다: 방 전체를 다시(숨긴 글 반영)
async function poll(full = false) {
  if (!room || pollBusy) return;
  pollBusy = true;
  const r = room;
  try {
    const now = Date.now();
    const doFull = full || now - fullAt > 30000;
    const prefix = `sch-m-${r}-`;
    const gt = doFull ? null : prefix + (now - 120000).toString(36).padStart(9, '0');
    const rows = await fetchAll(prefix, gt);
    if (r !== room) return;
    if (doFull) { msgs = new Map(); fullAt = now; }
    let changed = doFull;
    for (const row of rows) {
      const m = { id: row.id, ...row.data };
      if (m.hidden) { if (msgs.delete(m.id)) changed = true; continue; }
      if (!msgs.has(m.id)) changed = true;
      msgs.set(m.id, m);
    }
    if (changed) render(false);
    if (doFull) loadVisitors(r);
  } catch (e) {
    console.warn(e);
    $('ssuStat').textContent = '연결이 잠시 끊겼어요 · 다시 시도 중';
  } finally { pollBusy = false; }
}
// 다른 사람이 3D에서 말하면 바로 한 번 더 확인
export function nudge() { setTimeout(() => poll(false), 600); }

let visitors = 0;
async function loadVisitors(r) {
  try {
    const rows = await fetchAll('sch-v-');
    const set = new Set();
    for (const v of rows) if (v.data?.room === r && !v.data.hidden) set.add(`${v.data.sid}_${v.data.name}`);
    for (const m of msgs.values()) set.add(`${m.sid}_${m.name}`);
    if (r === room) { visitors = set.size; stat(); }
  } catch (e) { console.warn(e); }
}

function stat() {
  const mins = enterAt ? Math.floor((Date.now() - enterAt) / 60000) : 0;
  $('ssuStat').textContent = `지금까지 다녀간 분 ${visitors}명 · 이 방에 머문 시간 ${mins}분`;
}

const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function scrollBottom(force) {
  const l = $('ssuList');
  if (force || l.scrollHeight - l.scrollTop - l.clientHeight < 80) l.scrollTop = l.scrollHeight;
}
function render(force) {
  const list = [...msgs.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  const l = $('ssuList');
  const nearBottom = l.scrollHeight - l.scrollTop - l.clientHeight < 80;
  if (!list.length) {
    l.innerHTML = '<p class="ssu-empty">아직 남겨진 이야기가 없어요.<br>첫 생각을 남겨 주세요 🌷</p>';
  } else {
    l.innerHTML = list.map((m) => {
      const mine = m.sid === who.sid && m.name === who.name;
      let body = '';
      if (m.kind === 'photo' && m.url) body = `<a href="${esc(m.url)}" target="_blank" rel="noopener"><img src="${esc(m.url)}" alt="올린 사진" loading="lazy"></a>`;
      else if (m.kind === 'voice' && m.url) body = `<audio controls preload="none" src="${esc(m.url)}"></audio>`;
      if (m.text) body += `<p>${esc(m.text)}</p>`;
      if (!body) body = '<p class="dim">(내용 없음)</p>';
      const from = m.src === '3d' ? '3D' : '앱';
      return `<div class="ssu-msg${mine ? ' mine' : ''}"><div class="who">${esc(m.name || '참가자')}<span>${hhmm(m.at)} · ${from}</span></div>${body}</div>`;
    }).join('');
  }
  if (force || nearBottom) l.scrollTop = l.scrollHeight;
  stat();
}

// ───────── 머문 시간(30초마다 + 방 옮길 때 + 창 닫을 때)
let enterAt = 0, visitTimer = 0;
function saveVisit(r, at, keepalive = false) {
  if (!r || !at || !who.sid) return;
  const data = { sid: who.sid, name: who.name, room: r, enterAt: at, lastAt: Date.now(), src: '3d' };
  const id = `sch-v-${hex(`${who.sid}_${who.name}`)}-${r}-${at.toString(36)}`;
  // 창을 닫을 때도 끝까지 보내지도록 keepalive fetch 로 직접 저장(upsert)
  return fetch(`${SUPABASE_URL}/rest/v1/${TABLE}`, {
    method: 'POST', keepalive,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id, data }),
  }).catch((e) => console.warn(e));
}

// 3D 방에 들어갈 때마다 부름(scene id → 토론방 key)
export function enterScene(sceneId) {
  const r = roomByScene(sceneId);
  if (room && enterAt) saveVisit(room, enterAt);
  clearInterval(pollTimer); clearInterval(visitTimer);
  room = r ? r.key : null;
  msgs = new Map(); visitors = 0;
  if (!r) { $('ssuQ').hidden = true; $('ssuPanel').hidden = true; enterAt = 0; return; }
  $('ssuQ').hidden = false; $('ssuPanel').hidden = false;
  $('ssuQLabel').textContent = `${r.icon} ${r.label}`;
  $('ssuQText').textContent = r.question;
  $('ssuList').innerHTML = '<p class="ssu-empty">이 방에 남겨진 이야기를 불러오는 중…</p>';
  enterAt = Date.now();
  saveVisit(room, enterAt);
  stat();
  poll(true);
  pollTimer = setInterval(() => poll(false), POLL_MS);
  visitTimer = setInterval(() => { saveVisit(room, enterAt); stat(); }, VISIT_MS);
}
// 질문 카드·이야기 창에 가리지 않는 화면 칸(px) — 3D 장면을 이 칸 가운데에 그린다
export function freeArea() {
  const q = $('ssuQ'), p = $('ssuPanel');
  if (!q || q.hidden || !p || p.hidden) return null;
  const qr = q.getBoundingClientRect(), pr = p.getBoundingClientRect();
  const w = innerWidth, h = innerHeight;
  if (w > 1100) return { x0: 0, x1: pr.left, y0: qr.bottom, y1: h - 90 }; // 이야기 창이 오른쪽
  const bar = document.getElementById('roomBar').getBoundingClientRect();
  return { x0: 0, x1: w, y0: qr.bottom, y1: Math.min(pr.top, bar.top) };   // 이야기 창이 아래쪽
}
export const currentRoomLabel = () => (room ? roomByKey(room).label : '');

addEventListener('pagehide', () => { if (SSU_ON && room) saveVisit(room, enterAt, true); });
addEventListener('visibilitychange', () => { if (SSU_ON && room && document.visibilityState === 'hidden') saveVisit(room, enterAt, true); });

// 시험용
if (SSU_ON) window.__ssu = { who, get room() { return room; }, get msgs() { return msgs; }, poll };
