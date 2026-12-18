// Family table: everyone plays on their own phone at one table. One phone hosts (runs the game and
// the computer players for any empty seats); the others join with a four-letter code or a QR code.
// Logic: src/net/host.js (pure, tested). Connection: src/net/peer.js (PeerJS / WebRTC).
// Routes: #/family (start), #/family/host (your table), #/family/join/CODE (join someone's table).
import { h, esc, richText, modal, toast } from '../dom.js';
import { tileSVG } from '../tiles-svg.js';
import { meiSays } from '../teacher.js';
import { ICONS, sealSVG } from '../decor.js';
import { loadEngine, loadAI } from '../engine.js';
import { applyArt } from '../art.js';
import { oppHTML, pondHTML, meHTML, meldHTML, bonusHTML, sizes, WIND_ZH, WIND_EN } from '../play-table.js';
import { playerPortrait } from '../teacher.js';
import { nameOf, describe } from '../../engine/tiles.js';
import { billEl } from './learn.js';
import { showMeaning } from '../meaning.js';
import { openRulesCard } from '../rules-card.js';
import * as garden from '../garden.js';
import { FamilyHost, PROTOCOL, cleanCode, makeCode, makeToken } from '../../net/host.js';
import { openTable, joinTable, errorText, keepAwake } from '../../net/peer.js';

const HOST_KEY = 'mahjong.family.host.v1';
const JOIN_KEY = 'mahjong.family.join.v1';
const DIFFS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const WINDS = ['wE', 'wS', 'wW', 'wN'];
const FRESH_MS = 12 * 3600 * 1000; // offer to re-open / rejoin a table for half a day

const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota / blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const fresh = (x) => x && Date.now() - new Date(x.savedAt || x.at || 0).getTime() < FRESH_MS;

// The table survives moving to other screens (Rules, Tile gallery...) while the app stays open.
// host:  { role, host: FamilyHost, net, links: Map(seat → link), seen: [], status, log, ui }
// guest: { role, code, name, token, seat, conn, msg, status, error, log, ui, closed }
let F = null;

/** The join link for a code: this page's address with #/family/join/CODE. */
const joinURL = (code) => `${location.origin}${location.pathname}#/family/join/${code}`;
const baseURL = () => `${location.origin}${location.pathname}`;

// ================================================================ host side
async function startHosting(ctx, saved = null) {
  const engine = await loadEngine();
  const ai = await loadAI();
  const p = ctx.store.load();
  const opts = { engine, ai, delay: () => (p.settings.animSpeed === 'off' ? 80 : ctx.store.load().settings.aiDelay ?? 700) };
  const host = saved ? FamilyHost.restore(saved, opts)
    : new FamilyHost({ ...opts, code: makeCode(), hostName: p.name && p.name !== 'Player' ? p.name : 'Host', cfg: { length: p.settings.length || 'east', minFaan: p.settings.minFaan ?? 1 } });
  const S = { role: 'host', host, links: new Map(), seen: [0, 0, 0, 0], status: 'opening', log: [], ui: null, net: null };
  F = S;
  host.on(() => hostBroadcast(S));
  saveHost(S);
  S.beat = setInterval(() => {
    const now = Date.now();
    for (const [seat, link] of S.links) if (now - (S.seen[seat] || now) > 20000) link.close(); // a phone that went quiet
  }, 5000);
  try {
    S.net = await openTable(host.code, {
      onLink: (link) => hostLink(S, link),
      onStatus: (st, e) => {
        if (st === 'open') S.status = 'open';
        else if (st === 'waiting-id') S.status = 'reopening';
        else if (st === 'broker-lost') S.status = 'broker-lost';
        else if (st === 'error' && e?.type !== 'peer-unavailable') S.status = 'broker-lost';
        S.ui?.status();
      },
    });
    if (F !== S) { S.net.close(); return S; }
    S.status = 'open';
  } catch (e) {
    console.error(e);
    S.status = 'failed'; S.error = errorText(e);
  }
  S.ui?.status();
  return S;
}

function saveHost(S) { ls.set(HOST_KEY, S.host.toJSON()); }

function hostLink(S, link) {
  let seat = -1;
  link.onMessage((m) => {
    if (!m || typeof m !== 'object') return;
    if (seat >= 0) S.seen[seat] = Date.now();
    if (m.t === 'hello') {
      const r = S.host.join({ name: m.name, token: m.token, v: m.v });
      if (r.error) { link.send({ t: 'error', text: r.error, fatal: true }); setTimeout(() => link.close(), 800); return; }
      seat = r.seat;
      S.seen[seat] = Date.now();
      const old = S.links.get(seat);
      S.links.set(seat, link);
      if (old && old !== link) old.close();
      link.send({ t: 'welcome', seat, token: S.host.seats[seat].token, code: S.host.code, hostName: S.host.seats[0].name });
      link.send(S.host.started ? S.host.stateFor(seat, { full: true }) : S.host.lobby());
      if (r.rejoined && S.host.started) toast(`${S.host.seats[seat].name} is back at the table.`);
      else if (!r.rejoined) S.ui?.sound?.('good');
      return;
    }
    if (seat < 0) return;
    if (m.t === 'ping') { link.send({ t: 'pong' }); return; }
    if (m.t === 'act') {
      const r = S.host.submit(seat, m.action);
      if (r.error === 'stale') link.send(S.host.stateFor(seat));
      else if (r.error) link.send({ t: 'error', text: r.error });
    }
  });
  link.onClose(() => {
    if (seat >= 0 && S.links.get(seat) === link) {
      S.links.delete(seat);
      const nm = S.host.seats[seat]?.name;
      S.host.disconnect(seat);
      if (S.host.started && nm && F === S) toast(`${nm}'s phone lost the connection.`, { tone: 'bad', ms: 3500 });
    }
  });
}

function hostBroadcast(S) {
  saveHost(S);
  for (const [seat, link] of S.links) link.send(S.host.started ? S.host.stateFor(seat) : S.host.lobby());
  if (S.ui) S.ui.update(S.host.started ? S.host.stateFor(0) : S.host.lobby());
}

function endHosting(S, { forget = true } = {}) {
  for (const link of S.links.values()) { link.send({ t: 'bye' }); }
  setTimeout(() => { for (const link of S.links.values()) link.close(); S.net?.close(); }, 300);
  clearInterval(S.beat);
  S.host.close();
  if (forget) ls.del(HOST_KEY);
  if (F === S) F = null;
}

// ================================================================ guest side
function startGuest(code, name, token) {
  const S = { role: 'guest', code, name, token: token || makeToken(), seat: -1, conn: null, msg: null, status: 'connecting', error: null, log: [], ui: null, closed: false, tries: 0, welcomed: false };
  F = S;
  ls.set(JOIN_KEY, { code, name, token: S.token, at: new Date().toISOString() });
  S.beat = setInterval(() => {
    if (S.closed || !S.conn) return;
    S.conn.link.send({ t: 'ping' });
    if (Date.now() - (S.lastPong || Date.now()) > 16000) { S.conn.close(); }
  }, 5000);
  S.onVisible = () => { if (document.visibilityState === 'visible' && !S.closed && S.status === 'lost') guestConnect(S); };
  document.addEventListener('visibilitychange', S.onVisible);
  guestConnect(S);
  return S;
}

async function guestConnect(S) {
  if (S.closed || S.connecting) return;
  S.connecting = true;
  clearTimeout(S.retry);
  S.status = S.welcomed ? 'reconnecting' : 'connecting';
  S.ui?.status();
  try {
    const c = await joinTable(S.code);
    if (S.closed) { c.close(); return; }
    S.conn = c; S.lastPong = Date.now(); S.tries = 0;
    c.link.onMessage((m) => guestMessage(S, m));
    c.link.onClose(() => {
      if (S.conn !== c) return;
      S.conn = null;
      if (S.closed) return;
      S.status = 'lost'; S.ui?.status();
      S.retry = setTimeout(() => guestConnect(S), 1500);
    });
    c.link.send({ t: 'hello', name: S.name, token: S.token, v: PROTOCOL });
  } catch (e) {
    console.warn('[family] join failed', e);
    S.tries++;
    if (!S.welcomed && S.tries >= 2) { S.status = 'failed'; S.error = errorText(e); S.ui?.status(); return; }
    S.status = 'lost'; S.error = errorText(e); S.ui?.status();
    S.retry = setTimeout(() => guestConnect(S), Math.min(10000, 2000 + S.tries * 1500));
  } finally { S.connecting = false; }
}

function guestMessage(S, m) {
  if (!m || typeof m !== 'object' || S.closed) return;
  S.lastPong = Date.now();
  if (m.t === 'welcome') {
    S.seat = m.seat; S.token = m.token; S.welcomed = true; S.hostName = m.hostName; S.status = 'ok'; S.error = null;
    ls.set(JOIN_KEY, { code: S.code, name: S.name, token: S.token, at: new Date().toISOString() });
    S.ui?.status();
    return;
  }
  if (m.t === 'error') {
    if (m.fatal) { S.closed = true; S.status = 'failed'; S.error = m.text; ls.del(JOIN_KEY); S.conn?.close(); S.ui?.status(); }
    else toast(m.text, { tone: 'bad', ms: 4000 });
    return;
  }
  if (m.t === 'bye') {
    S.closed = true; S.status = 'ended'; ls.del(JOIN_KEY); S.conn?.close(); S.ui?.status();
    return;
  }
  if (m.t === 'lobby' || m.t === 'state') S.ui ? S.ui.update(m) : absorb(S, m);
}

function endGuest(S) {
  S.closed = true;
  clearInterval(S.beat); clearTimeout(S.retry);
  document.removeEventListener('visibilitychange', S.onVisible);
  try { S.conn?.close(); } catch { /* ignore */ }
  ls.del(JOIN_KEY);
  if (F === S) F = null;
}

/** Keep the latest message and the running log, whether or not the table is on screen. */
function absorb(S, m) {
  if (m.t === 'state') {
    if (m.reset) S.log = [];
    for (const e of m.events) S.log.push(e);
  }
  if (m.t === 'lobby' && S.msg?.t === 'state') S.log = [];
  S.msg = m;
}

/** Send a move: the host applies its own directly; a guest sends it over the link. */
function sendAct(action) {
  if (!F) return;
  if (F.role === 'host') {
    const r = F.host.submit(0, action);
    if (r.error && r.error !== 'stale') toast(r.error, { tone: 'bad' });
    else if (r.error === 'stale') F.ui?.update(F.host.stateFor(0));
  } else if (F.conn) F.conn.link.send({ t: 'act', action });
  else toast('Not connected to the table right now. Reconnecting…', { tone: 'bad' });
}

// ================================================================ screens
export async function render(main, params, ctx) {
  const [what, arg] = params;
  if (what === 'host') {
    if (!F || F.role !== 'host') {
      if (F) endGuest(F);
      const saved = arg === 'resume' ? ls.get(HOST_KEY) : null;
      await startHosting(ctx, saved && fresh(saved) ? saved : null);
      history.replaceState(null, '', '#/family/host');
    }
    return renderRoom(main, ctx);
  }
  if (what === 'join') {
    const code = cleanCode(arg);
    if (F && F.role === 'guest' && F.code === code && !F.closed) return renderRoom(main, ctx);
    // back on a table you were at (app closed, phone restarted): sit straight back down
    const saved = ls.get(JOIN_KEY);
    if (code && saved?.code === code && saved.token && saved.name && fresh(saved) && params[2] !== 'edit') {
      if (F) (F.role === 'host' ? endHosting(F) : endGuest(F));
      startGuest(code, saved.name, saved.token);
      return renderRoom(main, ctx);
    }
    renderJoin(main, ctx, code);
    return () => {};
  }
  if (F && ((F.role === 'host') || (F.role === 'guest' && !F.closed))) return renderRoom(main, ctx);
  renderStart(main, ctx);
  return () => {};
}

function renderStart(main, ctx) {
  ctx.setBar({ title: 'Family table', zh: '家', back: '#/' });
  const savedHost = ls.get(HOST_KEY);
  const savedJoin = ls.get(JOIN_KEY);
  main.append(h('div.settings.fam', {},
    meiSays('Play together, **each on your own phone**, sitting round one table. One of you hosts; everyone else joins with a four-letter code. If you are fewer than four, my friends Laozi, Zhuangzi and the Buddha take the empty seats.', { pose: 'smile', size: 96 }),
    fresh(savedHost) && savedHost.code ? h('a.btn.btn-gold.btn-big', { href: '#/family/host/resume' }, `Re-open your table ${savedHost.code} ›`) : null,
    fresh(savedJoin) && savedJoin.code ? h('a.btn.btn-gold.btn-big', { href: `#/family/join/${savedJoin.code}` }, `Rejoin table ${savedJoin.code} ›`) : null,
    h('div.fam-choices', {},
      h('a.card.lattice.fam-choice', { href: '#/family/host', onclick: () => ls.del(HOST_KEY) },
        h('span.fam-choice-zh.zh', {}, '開枱'),
        h('span', {}, h('b', {}, 'Host a table'), h('span.muted', {}, 'Your phone runs the game. Show the others the code or QR code.'))),
      h('a.card.lattice.fam-choice', { href: '#/family/join/' },
        h('span.fam-choice-zh.zh', {}, '坐'),
        h('span', {}, h('b', {}, 'Join a table'), h('span.muted', {}, 'Someone else is hosting. Type their code or scan their QR code.')))),
    h('details.card.fam-help', {},
      h('summary', {}, 'How does it work?'),
      h('ul', {},
        h('li', {}, 'Every phone needs the internet (home Wi-Fi or mobile data) — the phones find each other through a free connection service, then talk directly.'),
        h('li', {}, 'Each phone shows only its own tiles, exactly like a real table.'),
        h('li', {}, 'Keep the host\'s screen on. If a phone drops out, it reconnects by itself; meanwhile the host can let the computer play for that person.'),
        h('li', {}, 'Hints and "Why?" still work on every phone. Family games don\'t change your rank.')))));
}

function renderJoin(main, ctx, code) {
  ctx.setBar({ title: 'Join a table', zh: '坐', back: '#/family' });
  const p = ctx.store.load();
  const saved = ls.get(JOIN_KEY);
  const nameIn = h('input.fam-input', { type: 'text', maxlength: 16, autocomplete: 'nickname', placeholder: 'e.g. Mum', value: (saved?.name) || (p.name && p.name !== 'Player' ? p.name : '') });
  const codeIn = h('input.fam-input.fam-code-in', { type: 'text', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', placeholder: 'KQTZ', value: code || '', 'aria-label': 'Table code' });
  codeIn.addEventListener('input', () => { const c = cleanCode(codeIn.value); if (codeIn.value !== c) codeIn.value = c; });
  const msg = h('div.fam-msg', { 'aria-live': 'polite' });
  const go = h('button.btn.btn-primary.btn-big', { type: 'submit' }, 'Join ›');
  const form = h('form.card.lattice.fam-join', { onsubmit: (e) => {
    e.preventDefault();
    const c = cleanCode(codeIn.value), nm = nameIn.value.trim();
    if (c.length !== 4) { msg.replaceChildren(h('p.feedback.bad', {}, 'The code has four letters. The host can see it on their screen.')); codeIn.focus(); return; }
    if (!nm) { msg.replaceChildren(h('p.feedback.bad', {}, 'Type your name, so the others know who you are.')); nameIn.focus(); return; }
    if (nm !== p.name) ctx.store.update((q) => { if (!q.name || q.name === 'Player') q.name = nm; return q; });
    if (F) (F.role === 'host' ? endHosting(F) : endGuest(F));
    const token = saved?.code === c ? saved.token : null;
    startGuest(c, nm, token);
    history.replaceState(null, '', `#/family/join/${c}`);
    ctx.navigate(`#/family/join/${c}`);
  } },
  h('label.fam-field', {}, h('b', {}, 'Your name'), nameIn),
  h('label.fam-field', {}, h('b', {}, 'Table code'), codeIn),
  msg,
  h('div.btn-row.end', {}, go));
  main.append(h('div.settings.fam', {},
    meiSays('Type the **four letters** shown on the host\'s phone. (Scanning the host\'s QR code with your camera brings you straight here.)', { pose: 'explain', size: 84 }),
    form));
  requestAnimationFrame(() => (code ? nameIn : codeIn).focus());
}

// ---------------------------------------------------------------- lobby or table
function renderRoom(main, ctx) {
  const S = F;
  let mode = null; // 'wait' | 'lobby' | 'table'
  let table = null;
  const release = keepAwake();
  const stat = h('div.fam-status.hidden', { role: 'status' });
  const body = h('div.fam-room');

  const statusLine = () => {
    let text = '', tone = '', btn = null;
    if (S.role === 'host') {
      if (S.status === 'opening') text = 'Opening your table…';
      else if (S.status === 'reopening') text = 'Re-opening your table (this can take up to a minute after a reload)…';
      else if (S.status === 'broker-lost') { text = 'Lost touch with the connection service. Phones already at the table keep playing; new phones can join once it\'s back.'; tone = 'warn'; }
      else if (S.status === 'failed') { text = `Couldn't open the table: ${S.error}`; tone = 'bad'; btn = h('button.btn.btn-small', { type: 'button', onclick: () => { endHosting(S, { forget: false }); ctx.navigate('#/family/host/resume'); } }, 'Try again'); }
    } else {
      if (S.status === 'connecting') text = `Connecting to table ${S.code}…`;
      else if (S.status === 'reconnecting' || S.status === 'lost') { text = 'Lost the connection to the table. Reconnecting…'; tone = 'warn'; btn = h('button.btn.btn-small', { type: 'button', onclick: () => guestConnect(S) }, 'Retry now'); }
      else if (S.status === 'failed') { text = S.error || 'Couldn\'t join the table.'; tone = 'bad'; btn = h('a.btn.btn-small', { href: `#/family/join/${S.code}`, onclick: () => endGuest(S) }, 'Try again'); }
      else if (S.status === 'ended') { text = 'The host has closed the table. Thanks for playing!'; tone = 'warn'; btn = h('a.btn.btn-small', { href: '#/family', onclick: () => endGuest(S) }, 'OK'); }
    }
    stat.className = `fam-status ${tone}${text ? '' : ' hidden'}`;
    stat.replaceChildren(h('span', {}, text), btn || '');
  };

  const show = (msg) => {
    const want = !msg ? 'wait' : msg.t === 'state' ? 'table' : 'lobby';
    if (want !== mode) {
      table?.destroy();
      table = null;
      mode = want;
      main.className = want === 'table' ? 'screen full play fam-play' : 'screen';
      main.replaceChildren();
      if (want === 'table') {
        ctx.hideBar();
        table = mountTable(main, ctx, S, stat);
      } else {
        ctx.setBar({ title: S.role === 'host' ? 'Your table' : 'Family table', zh: '家', back: '#/family' });
        main.append(stat, body);
      }
    }
    if (mode === 'table') table.update(msg);
    else if (mode === 'lobby') body.replaceChildren(lobbyEl(S, msg, ctx));
    else body.replaceChildren(h('div.fam-wait', {}, meiSays(S.role === 'host' ? 'Laying out the tiles…' : `Knocking on the door of table **${S.code}**…`, { pose: 'tea', size: 84 })));
    statusLine();
  };

  S.ui = {
    update(m) { if (S.role === 'guest') absorb(S, m); else absorb(S, m); show(S.msg); },
    status() { statusLine(); if (mode === 'wait' || mode === 'lobby') show(S.msg); },
    sound(k) { ctx.sound?.[k]?.(); },
  };
  garden.mode('home');
  if (S.role === 'host') { const m = S.host.started ? S.host.stateFor(0, { full: true }) : S.host.lobby(); S.log = []; absorb(S, m); }
  show(S.msg);
  return () => { if (F === S || S.ui) S.ui = null; table?.destroy(); release(); };
}

function seatLabel(i) { return `${WIND_ZH[WINDS[i]]} ${WIND_EN[WINDS[i]]}`; }

function lobbyEl(S, L, ctx) {
  const isHost = S.role === 'host';
  const H = isHost ? S.host : null;
  const people = L.seats.filter((s) => s.kind !== 'ai').length;
  const seg = (opts, cur, set, disabled) => h('div.seg', { role: 'group' }, opts.map(([v, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(cur === v), disabled: !!disabled, onclick: () => set(v) }, label)));
  const face = (s) => (s.model ? playerPortrait(s.model, { size: 40, alt: '' }) : `<span class="fam-face" aria-hidden="true">${esc((s.name || '?').trim()[0] || '?')}</span>`);
  const rows = L.seats.map((s, i) => h('li.fam-seat', { class: `k-${s.kind}${i === S.seat || (isHost && i === 0) ? ' mine' : ''}` },
    h('span.fam-wind', { title: `${WIND_EN[WINDS[i]]} seat for the first hand` }, WIND_ZH[WINDS[i]]),
    h('span.fam-seat-face', { html: face(s) }),
    isHost && i === 0 ? h('label.fam-seat-who', {},
      h('input.fam-input.fam-name-in', { type: 'text', maxlength: 16, value: s.name, 'aria-label': 'Your name', onchange: (e) => {
        const nm = e.target.value.trim(); if (!nm) return;
        H.rename(0, nm); ctx.store.update((q) => { q.name = nm; return q; });
      } }),
      h('span.muted.small', {}, 'Host (you) · tap to change your name')) : h('span.fam-seat-who', {},
      h('b', {}, s.name, i === S.seat ? ' (you)' : ''),
      h('span.muted.small', {}, s.kind === 'host' ? 'Host' : s.kind === 'human' ? (s.connected ? 'Joined' : 'Away') : `Computer player · ${s.diff}`)),
    isHost && s.kind === 'ai' ? seg(DIFFS, s.diff, (v) => H.setDiff(i, v)) : null,
    isHost && s.kind === 'human' ? h('button.btn.btn-small.btn-quiet', { type: 'button', title: 'Give this seat back to a computer player', onclick: () => H.kick(i) }, 'Remove') : null));

  const parts = [];
  if (isHost) {
    const url = joinURL(L.code);
    parts.push(h('section.card.lattice.fam-invite', {},
      h('div.fam-code-wrap', {},
        h('div.small.muted', {}, 'Table code'),
        h('div.fam-code', { 'aria-label': `Table code ${L.code.split('').join(' ')}` }, L.code),
        h('div.small.muted', {}, 'On the other phones: open this app, tap Family table → Join, and type the code. Or scan the QR code with the camera.')),
      qrEl(url),
      h('div.btn-row', {},
        navigator.share ? h('button.btn.btn-small', { type: 'button', onclick: () => navigator.share({ title: 'Mahjong family table', text: `Join my mahjong table: code ${L.code}`, url }).catch(() => {}) }, 'Share link') : null,
        h('button.btn.btn-small', { type: 'button', onclick: () => { navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => toast(url, { ms: 6000 })); } }, 'Copy link'))));
  } else {
    parts.push(meiSays(`You're at **${esc(L.seats[0].name)}'s** table (code **${L.code}**). We'll begin as soon as they tap **Start**.`, { pose: 'tea', size: 84 }));
  }
  parts.push(h('section.card.fam-seats', {},
    h('h2', { html: `At the table <span class="zh" style="color:var(--cinnabar)">四家</span> <span class="muted small">${people} ${people === 1 ? 'person' : 'people'}</span>` }),
    h('ul', {}, rows)));
  parts.push(h('section.card.fam-rules', {},
    h('div.set-row', {}, h('div.lbl', { html: '<b>Game length</b><span>East round: at least 4 hands. Full game: all four winds.</span>' }),
      seg([['east', 'East round'], ['full', 'Full game']], L.cfg.length, (v) => H?.setCfg({ length: v }), !isHost)),
    h('div.set-row', {}, h('div.lbl', { html: '<b>Minimum faan to win</b><span>1 while you learn; real Hong Kong tables use 3.</span>' }),
      seg([[0, '0'], [1, '1'], [3, '3']], L.cfg.minFaan, (v) => H?.setCfg({ minFaan: v }), !isHost))));
  if (isHost) {
    parts.push(h('div.btn-row.end', {},
      h('button.btn', { type: 'button', onclick: () => { if (confirm('Close this table? Everyone who joined will be told.')) { endHosting(S); ctx.navigate('#/family'); } } }, 'Close table'),
      h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'famStart', onclick: () => {
        const go = () => { H.start(); };
        if (people < 2) { modal(meiSays('Nobody has joined yet. Start anyway, with three computer players? (For a game on your own, **Play** on the home screen has more teaching help.)', { pose: 'thinking', compact: true }), { title: 'Start without anyone?', actions: [{ label: 'Start anyway', primary: true, onClick: go }], closeLabel: 'Wait' }); return; }
        go();
      } }, 'Start game ›')));
  } else {
    parts.push(h('div.btn-row.end', {}, h('a.btn', { href: '#/family', onclick: () => endGuest(S) }, 'Leave table')));
  }
  return h('div.settings.fam', {}, parts);
}

let qrMod = null;
function qrEl(url) {
  const box = h('div.fam-qr', { 'aria-label': 'QR code to join this table' });
  const paint = (m) => {
    try { const q = m.default(0, 'M'); q.addData(url); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { console.warn(e); }
  };
  if (qrMod) paint(qrMod); else import('../../vendor/qrcode/qrcode.mjs').then((m) => { qrMod = m; paint(m); }).catch(() => {});
  return box;
}

// ================================================================ the table
function mountTable(main, ctx, S, stat) {
  let alive = true;
  let msg = null;
  let selectedId = null, hintId = null, drawnAnim = null, animId = null;
  let rules = null, engine = null, ai = null;
  let shownHandEnd = 0, readySent = 0, endShown = false;
  Promise.all([loadEngine(), loadAI()]).then(([e, a]) => { engine = e; ai = a; });

  const bar = h('header.play-bar', {},
    h('a.pb-btn', { href: '#/', 'aria-label': 'Leave the table screen', html: '<span aria-hidden="true">‹</span><span class="pb-l">Menu</span>' }),
    h('div.pb-title', { html: '<span class="zh">家</span>' }),
    h('button.pb-btn', { type: 'button', onclick: () => showHint(), 'data-ui': 'hintButton', html: `${ICONS.hint}<span class="pb-l">Hint</span>` }),
    h('button.pb-btn', { type: 'button', onclick: () => openLog(), html: `${ICONS.why}<span class="pb-l">Why?</span>` }),
    h('button.pb-btn', { type: 'button', 'data-ui': 'rulesButton', onclick: () => openRulesCard({ minFaan: msg?.view.minFaan ?? 1 }), html: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V3zM6 3a2 2 0 0 0-2 2v2h2M9 8h6M9 12h6M9 16h4"/></svg><span class="pb-l">Rules</span>' }),
    h('button.pb-btn', { type: 'button', onclick: () => tableMenu(), 'data-ui': 'menu', html: `${ICONS.menu}<span class="pb-l">Table</span>` }));
  const table = h('div.table', { dataset: { anim: ctx.store.load().settings.animSpeed } });
  const away = h('div.fam-away.hidden', { 'aria-live': 'polite' });
  const ticker = h('button.ticker', { type: 'button', onclick: () => openLog(), 'aria-live': 'polite' });
  const actions = h('div.actions');
  const claimPanel = h('div.claim-panel.hidden', { 'data-ui': 'claimBar' });
  const wrap = h('div.table-wrap', {}, bar, stat, away, table, claimPanel, ticker, actions);
  main.append(wrap);
  applyArt(table, 'table-felt');
  applyArt(wrap, 'table-rosewood');

  const seats = () => msg?.lobby?.seats || [];
  const nameOfP = (q) => (q === msg.seat ? 'You' : msg.view.players[q]?.name || '');
  const faceFor = (q, size) => {
    const s = seats()[q];
    if (s?.model) return playerPortrait(s.model, { size, alt: '' });
    const nm = msg.view.players[q]?.name || '?';
    return `<span class="fam-face${s && !s.connected ? ' away' : ''}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.48)}px" aria-hidden="true">${esc(nm.trim()[0] || '?')}</span>`;
  };

  function draw() {
    if (!alive || !msg) return;
    const sz = sizes();
    const view = msg.view, legal = msg.legal, me = msg.seat;
    const kongIds = legal.filter((a) => a.type === 'kong').flatMap((a) => a.tileIds || []);
    const last = view.lastDiscard?.tile?.id ?? null;
    table.innerHTML = [1, 2, 3].map((r) => { const q = (me + r) % 4; return oppHTML(view, q, sz, { thinking: msg.thinking === q, face: faceFor(q, sz.phone ? 36 : 44) }); }).join('')
      + pondHTML(view, sz, { lastId: last, animId })
      + meHTML(view, sz, { selectedId, drawnAnim, hintId, legalKongIds: kongIds });
    const meInfo = table.querySelector('.me .me-info');
    if (meInfo) { const m = meterEl(view); if (m) meInfo.after(m); }
    table.classList.toggle('phone', sz.phone);
    table.style.setProperty('--pt', `${sz.pond}px`);
    animId = null; drawnAnim = null;
    drawAway();
    drawActions(view, legal);
  }

  /** Host: who is away, and the button to let the computer play for them. Guests: who we're waiting on. */
  function drawAway() {
    const list = seats().map((s, i) => ({ ...s, i })).filter((s) => s.kind === 'human' || s.covered).filter((s) => !s.connected);
    if (!list.length) { away.classList.add('hidden'); away.replaceChildren(); return; }
    away.classList.remove('hidden');
    away.replaceChildren(...list.map((s) => h('div.fam-away-row', {},
      h('span', {}, s.covered ? `The computer is playing for ${s.name} until their phone is back.` : `${s.name}'s phone has lost the connection. It reconnects by itself. If they closed the app, they open it again and tap "Back to the family table".`),
      S.role === 'host' ? h('button.btn.btn-small', { type: 'button', onclick: () => S.host.cover(s.i, !s.covered) }, s.covered ? 'Wait for them instead' : 'Let the computer play for them') : null)));
  }

  let meterCache = { key: '', n: 0, text: '' };
  function meterEl(view) {
    if (!engine || !['turn', 'claim'].includes(view.phase)) return null;
    const me = view.players[view.me];
    const kinds = view.hand.map((x) => x.kind);
    const melds = me.melds.map((m) => ({ type: m.type, kinds: m.kinds, concealed: !!m.concealed }));
    const key = kinds.slice().sort().join() + '|' + melds.length;
    if (meterCache.key !== key) {
      let n = 0, text = '';
      try {
        if (kinds.length % 3 === 2) {
          if (engine.isWinningHand(kinds, melds, rules)) { n = -1; text = '**Your hand is complete!**'; } else {
            let best = 9;
            for (const k of new Set(kinds)) { const rest = kinds.slice(); rest.splice(rest.indexOf(k), 1); best = Math.min(best, engine.shanten(rest, melds, rules)); }
            n = best;
            text = best === 0 ? '**Throw the right tile and you\'re ready** (one tile from winning)' : `After a good discard: **${best} tile ${best === 1 ? 'swap' : 'swaps'} from ready**`;
          }
        } else {
          n = engine.shanten(kinds, melds, rules);
          if (n === 0) { const w = engine.waits(kinds, melds, rules); text = `**Ready!** Waiting for ${w.length ? w.map((k) => `[[${k}]]`).join('') : 'a tile that is all used up'}`; }
          else text = `**${n} tile ${n === 1 ? 'swap' : 'swaps'} from ready**`;
        }
      } catch { text = ''; }
      meterCache = { key, n, text };
    }
    if (!meterCache.text) return null;
    const el = h('div.meter', { title: 'How close am I?' });
    el.innerHTML = `<span class="pips" aria-hidden="true">${[3, 2, 1, 0].map((i) => `<i class="${meterCache.n <= i ? 'on' : ''}"></i>`).join('')}</span><span class="meter-text">${richText(meterCache.text, { tileSize: 18 })}</span>`;
    return el;
  }

  const waitNames = () => (msg.waiting || []).filter((i) => i !== msg.seat).map((i) => msg.view.players[i]?.name).filter(Boolean);
  function drawActions(view, legal) {
    actions.replaceChildren();
    const me = msg.seat;
    if (view.phase === 'handEnd' || view.phase === 'gameEnd') {
      const iAmReady = (msg.ready || []).includes(me);
      const w = waitNames();
      actions.append(h('div.waiting', {}, view.phase === 'handEnd' && iAmReady && w.length ? `Waiting for ${w.join(' and ')} to finish reading…` : ''), h('span.grow'),
        h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'nextButton', onclick: () => { if (view.phase === 'handEnd') { shownHandEnd = 0; showHandEnd(); } else { endShown = false; showGameEnd(); } } },
          view.phase === 'handEnd' ? 'Hand result ›' : 'Final results ›'));
      return;
    }
    if (view.phase !== 'turn' || view.turn !== me) {
      let t = '';
      if (view.phase === 'turn') t = `${view.players[view.turn].name} is ${msg.thinking === view.turn ? 'thinking' : 'choosing a tile'}…`;
      else if (view.phase === 'claim') t = 'Waiting for calls…';
      actions.append(h('div.waiting', {}, t));
      return;
    }
    const win = legal.find((a) => a.type === 'win');
    const kongs = legal.filter((a) => a.type === 'kong');
    const sel = selectedId != null ? view.hand.find((x) => x.id === selectedId) : null;
    if (win) actions.append(h('button.btn.btn-gold.btn-big.glow', { type: 'button', 'data-ui': 'winButton', onclick: () => act({ type: 'win' }) }, 'Win! 食糊'));
    for (const k of kongs) actions.append(h('button.btn.btn-jade', { type: 'button', 'data-ui': 'kongButton', onclick: () => act(k) },
      h('span', {}, k.addToPung ? 'Add to pung → Kong' : 'Kong 槓'), h('span', { html: tileSVG(k.kind, { size: 22, depth: 'flat', labels: false }) })));
    if (msg.why) actions.append(h('button.btn.btn-small.why-win', { type: 'button', onclick: () => modal(meiSays(msg.why, { pose: 'thinking' }), { title: 'Why can\'t I win?' }) }, 'Complete — but why can\'t I win?'));
    actions.append(h('span.grow'),
      h('span.act-hint', {}, sel ? `Selected: ${nameOf(sel.kind)}. Tap it again, or Discard.` : 'Your turn — tap a tile to discard'),
      h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'discardButton', disabled: !sel, onclick: () => sel && discard(sel.id) }, 'Discard'));
  }

  function act(a) {
    selectedId = null; hintId = null;
    claimPanel.classList.add('hidden'); wrap.classList.remove('claiming');
    // show the move straight away; the next message from the host confirms it
    actions.replaceChildren(h('div.waiting', {}, '…'));
    sendAct(a);
  }
  function discard(id) {
    const a = msg.legal.find((x) => x.type === 'discard' && x.tileId === id);
    if (a) act(a);
  }
  table.addEventListener('click', (e) => {
    const b = e.target.closest('button.hand-tile');
    if (b && msg) {
      const id = Number(b.dataset.id);
      if (msg.view.phase !== 'turn' || msg.view.turn !== msg.seat) { showMeaning(b.dataset.kind); return; }
      if (selectedId === id) { discard(id); return; }
      selectedId = id; ctx.sound.tap(); draw(); return;
    }
    const t = e.target.closest('.tile[data-kind]');
    if (t && t.dataset.kind) showMeaning(t.dataset.kind);
  });

  // ---- events from the host → sounds, ticker, flashes
  const CALLS = { chow: ['上', 'Chow'], pung: ['碰', 'Pung'], kong: ['槓', 'Kong'], win: ['食糊', 'Mahjong!'], self: ['自摸', 'Self-drawn!'] };
  function callFlash(player, kind) {
    const [zh, en] = CALLS[kind] || [];
    if (!zh) return;
    const el = h('div.call-flash', { class: kind === 'win' || kind === 'self' ? 'big' : '', 'aria-hidden': 'true' }, h('span.cf-zh', {}, zh), h('span.cf-en', {}, `${nameOfP(player)} · ${en}`));
    wrap.append(el);
    setTimeout(() => el.remove(), kind === 'win' || kind === 'self' ? 2600 : 1500);
  }
  function celebrate() {
    const box = h('div.confetti', { 'aria-hidden': 'true' });
    for (let i = 0; i < 46; i++) {
      const c = h('i'); const gold = i % 3 === 0;
      c.style.cssText = `--x:${Math.random() * 100}%;--r:${Math.random() * 720 - 360}deg;--d:${Math.random() * 0.8}s;--t:${2.4 + Math.random() * 1.6}s;--w:${6 + Math.random() * 8}px;background:${gold ? '#e8c060' : i % 2 ? '#c0392f' : '#e0566a'}`;
      box.append(c);
    }
    wrap.append(box); setTimeout(() => box.remove(), 4800);
  }
  function buzz() { try { if (ctx.store.load().settings.buzz !== false) navigator.vibrate?.(35); } catch { /* not supported */ } }

  function events(evs, quiet) {
    let tick = null;
    const me = msg.seat;
    for (const e of evs) {
      if (['discard', 'claim', 'kong', 'flower', 'win', 'exhaustiveDraw', 'headBump', 'claimLost', 'addKongDeclared', 'deal'].includes(e.type)) tick = e;
      if (quiet) continue;
      if (e.type === 'discard') { animId = e.tileId; ctx.sound.discard(); }
      if (e.type === 'draw' && e.player === me) { drawnAnim = e.tileId; ctx.sound.draw(); }
      if (e.type === 'claim') { ctx.sound.call(e.claim); callFlash(e.player, e.claim); }
      if (e.type === 'kong') { ctx.sound.call('kong'); callFlash(e.player, 'kong'); }
      if (e.type === 'win') { ctx.sound.mahjong(e.player === me); if (e.player !== me) ctx.sound.bad(); callFlash(e.player, e.selfDrawn ? 'self' : 'win'); if (e.player === me) celebrate(); }
      if (e.type === 'exhaustiveDraw') ctx.sound.draw0();
    }
    if (tick) ticker.innerHTML = `<span class="tk-icon">${ICONS.why}</span><span class="tk-text">${richText(tick.text)}</span>`;
  }

  function update(m) {
    const prev = msg;
    msg = m;
    if (!rules && engine) rules = engine.HK_RULES.withOptions({ minFaan: m.lobby.cfg.minFaan, length: m.lobby.cfg.length });
    events(m.events, m.reset);
    const v = m.view;
    if (selectedId != null && !v.hand.some((x) => x.id === selectedId)) selectedId = null;
    if (!(v.phase === 'turn' && v.turn === m.seat)) { selectedId = null; hintId = null; }
    draw();
    const myTurn = v.phase === 'turn' && v.turn === m.seat && m.legal.length;
    const wasMyTurn = prev && prev.view.phase === 'turn' && prev.view.turn === prev.seat && prev.legal.length;
    if (myTurn && !wasMyTurn) buzz();
    if (v.phase === 'claim' && m.legal.length) { if (!(prev?.view.phase === 'claim' && prev.legal.length && prev.seq === m.seq)) { showClaim(); buzz(); } }
    else { claimPanel.classList.add('hidden'); wrap.classList.remove('claiming'); }
    if (v.phase === 'handEnd') showHandEnd();
    if (v.phase === 'gameEnd') showGameEnd();
    if (v.phase !== 'handEnd' && v.phase !== 'gameEnd') document.querySelectorAll('.modal-back.fam-end').forEach((x) => x.remove());
  }
  // rules need the engine; it's usually loaded long before the first message
  loadEngine().then((e) => { engine = e; if (msg && !rules) { rules = e.HK_RULES.withOptions({ minFaan: msg.lobby.cfg.minFaan, length: msg.lobby.cfg.length }); draw(); } });

  // ---- claim prompt
  function showClaim() {
    const v = msg.view, legal = msg.legal, me = msg.seat;
    const c = v.claim; if (!c) return;
    const k = c.tile.kind;
    const from = v.players[c.from];
    const where = ['', 'on your right', 'opposite you', 'on your left'][(c.from - me + 4) % 4];
    const explain = [];
    const btns = legal.map((a) => {
      let label, tiles = null, cls = 'btn-jade', ui;
      if (a.type === 'win') { label = 'Win! 食糊'; cls = 'btn-gold glow'; ui = 'winButton'; explain.push(`**Win:** this ${nameOf(k)} completes your hand!`); }
      else if (a.type === 'pung') { label = 'Pung 碰'; tiles = [k, k, k]; ui = 'pungButton'; explain.push(`**Pung:** you have two ${nameOf(k)} — take this one to make three of a kind.`); }
      else if (a.type === 'kong') { label = 'Kong 槓'; tiles = [k, k, k, k]; ui = 'kongButton'; explain.push(`**Kong:** with this one you have all four ${nameOf(k)}.`); }
      else if (a.type === 'chow') { label = 'Chow 上'; tiles = a.kinds; ui = 'chowButton'; if (!explain.some((x) => x.startsWith('**Chow'))) explain.push(`**Chow:** a run of three. Allowed because ${from.name} is on your left.`); }
      else { label = 'Pass'; cls = ''; ui = 'passButton'; }
      return h('button.btn.btn-big', { type: 'button', class: cls, 'data-ui': ui, onclick: () => act(a) },
        h('span', {}, label), tiles ? h('span.mini', { html: tiles.map((x) => tileSVG(x, { size: 24, depth: 'flat', labels: false })).join('') }) : null);
    });
    claimPanel.replaceChildren(
      h('div.claim-head', {},
        h('div.claim-tile', { html: tileSVG(k, { size: 56, highlighted: true }) }),
        h('div', {},
          h('div.claim-title', { html: `${esc(from.name)} <span class="muted">(${WIND_EN[from.seatWind] || ''}, ${where})</span> discarded <b>${esc(nameOf(k))}</b> <span class="zh">${describe(k).zh}</span>` }),
          h('div.claim-explain', { html: explain.map((x) => richText(x)).join('<br>') }))),
      h('div.claim-btns', {}, btns),
      h('div.claim-foot', {}, h('button.btn.btn-small.btn-quiet', { type: 'button', onclick: () => showHint(), html: `${ICONS.hint} What would Master Kong do?` })));
    claimPanel.classList.remove('hidden');
    wrap.classList.add('claiming');
    requestAnimationFrame(() => claimPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  // ---- hint (worked out on this phone, from this player's own view)
  function showHint() {
    if (!msg || !ai || !rules) { toast('One moment…'); return; }
    const v = msg.view, legal = msg.legal;
    if (!legal.length || v.phase === 'handEnd') { toast('Nothing to decide right now — wait for your turn.'); return; }
    let res = null;
    try { res = ai.hint(v, legal, rules); } catch (e) { console.error(e); }
    if (!res) { toast('No hint available.'); return; }
    const a = res.action;
    let what;
    if (a.type === 'discard') { what = `I would discard the **${nameOf(a.kind)}** [[${a.kind}]].`; hintId = a.tileId; selectedId = a.tileId; draw(); }
    else if (a.type === 'pass') what = 'I would **pass** on this one.';
    else if (a.type === 'win') what = '**Win!** Your hand is complete — declare it!';
    else if (a.type === 'chow') what = `I would **chow** to make ${a.kinds.map((x) => `[[${x}]]`).join('')}.`;
    else what = `I would **${a.type}**${a.kind ? ` the ${nameOf(a.kind)}` : ''}.`;
    const reasons = (res.reasons || []).map((r) => `• ${r}`).join('\n');
    modal(h('div', {}, meiSays(`${what}${reasons ? `\n${reasons}` : ''}`, { pose: 'wink' })), { title: `${ICONS.hint} Hint`, closeLabel: 'Thanks!' });
  }

  function openLog() {
    const items = [...(S.log || [])].reverse().slice(0, 160);
    modal(h('div', {},
      h('p.muted.small', {}, 'Everything that has happened, newest first, explained in plain English. You only see your own tiles here, just like at a real table.'),
      h('div.log', {}, items.map((e) => h('div.log-item', { class: `t-${e.type}` }, h('span.log-hand', {}, `#${e.hand ?? ''}`), h('span', { html: richText(e.text || '') }))))),
    { title: `${ICONS.why} Why did that happen?`, wide: true });
  }

  function tableMenu() {
    const L = msg.lobby;
    const isHost = S.role === 'host';
    const s = ctx.store.load().settings;
    const speed = h('div.seg', {}, [['slow', 'Slow', 1100], ['normal', 'Normal', 700], ['fast', 'Fast', 300]].map(([, label, ms]) =>
      h('button', { type: 'button', 'aria-pressed': String((s.aiDelay ?? 700) === ms), onclick: (e) => { ctx.store.update((p) => { p.settings.aiDelay = ms; return p; }); [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, label)));
    const m = modal(h('div', {},
      h('div.set-row', {}, h('div.lbl', { html: `<b>Table ${esc(L.code)}</b><span>${L.cfg.length === 'full' ? 'Full game' : 'East round'} · min ${L.cfg.minFaan} faan</span>` })),
      h('ul.fam-mini-seats', {}, L.seats.map((x, i) => h('li', {}, `${WIND_ZH[msg.view.players[i].seatWind]} ${x.name}${i === msg.seat ? ' (you)' : ''}`, h('span.muted.small', {}, x.kind === 'ai' && !x.covered ? ` · computer, ${x.diff}` : x.covered ? ' · computer playing for now' : x.connected ? '' : ' · away')))),
      isHost ? h('div.set-row', {}, h('div.lbl', { html: '<b>Computer speed</b><span>How long each computer player takes per turn.</span>' }), speed) : null,
      h('div.btn-row', { style: { marginTop: '.8rem' } },
        h('a.btn', { href: '#/scoring/reference', onclick: () => m.close() }, 'Scoring hands'),
        h('a.btn', { href: '#/tiles', onclick: () => m.close() }, 'Tile gallery'),
        isHost ? h('button.btn', { type: 'button', onclick: () => { m.close(); if (confirm('End this game for everyone and go back to the table setup?')) S.host.newGame(); } }, 'New game…') : null,
        h('button.btn.btn-quiet', { type: 'button', onclick: () => {
          m.close();
          if (isHost) { if (confirm('Close the table? The game ends for everyone.')) { endHosting(S); ctx.navigate('#/family'); } }
          else if (confirm('Leave the table? The host can let the computer play for you.')) { endGuest(S); ctx.navigate('#/family'); }
        } }, isHost ? 'Close table' : 'Leave table'))),
    { title: 'Table' });
  }

  // ---- hand end
  function handSummary(r) {
    const me = msg.seat, players = msg.view.players;
    const mine = r.deltas[me];
    const pts = (n) => `${Math.abs(n)} point${Math.abs(n) === 1 ? '' : 's'}`;
    if (r.type !== 'win') return 'Nobody won this hand. **No points change hands.**';
    const w = players[r.winner].name;
    if (r.winner === me) return `**You won ${pts(mine)}!**`;
    if (r.from === me) return `${w} won with the tile you threw away, so **you pay ${pts(mine)}**.`;
    if (r.selfDrawn) return `${w} drew the winning tile themselves, so everyone pays. **You pay ${pts(mine)}.**`;
    return `${w} won with ${players[r.from].name}'s discard. ${players[r.from].name} pays, **so you pay nothing.**`;
  }
  function showHandEnd() {
    const r = msg.view.result;
    if (!r || shownHandEnd === r.handNumber) return;
    shownHandEnd = r.handNumber;
    const me = msg.seat, players = msg.view.players;
    const body = h('div.hand-end');
    body.append(h('p.he-summary', { html: richText(handSummary(r)) }));
    if (r.type === 'win') {
      const w = r.winner;
      let marked = false;
      const ms = 46 > window.innerWidth / 16 ? Math.floor(window.innerWidth / 17) : 40;
      body.append(
        meiSays(w === me ? (r.selfDrawn ? 'You drew the winning tile yourself — **self-drawn**! Everyone pays you. 好嘢!' : 'You won! Wonderful — let\'s count your faan.')
          : r.from === me ? `${players[w].name} won on **your** discard, so you pay for the whole hand. It happens to everyone!`
            : `${players[w].name} won this hand. Let's see how they did it.`, { pose: w === me ? 'cheer' : r.from === me ? 'thinking' : 'explain', size: 84, compact: true }),
        h('div.he-hand', {}, h('div.pick-hand', { html: r.hands[w].map((k) => { const hl = !marked && k === r.winTile && (marked = true); return `<span class="tile" data-kind="${k}">${tileSVG(k, { size: ms, highlighted: hl })}</span>`; }).join('')
          + (r.melds[w] || []).map((m) => meldHTML(m, ms)).join('') + bonusHTML((r.bonus[w] || []).map((kind) => ({ kind })), Math.round(ms * 0.8), players[w].seat) })),
        (() => {
          const parts = [
            h('p.center.small.muted', {}, r.score?.decompositionText ? `Split: ${r.score.decompositionText}` : ''),
            r.score ? billEl(r.score.items, r.score.faan) : null,
            r.score ? h('p.small', { html: richText(`${r.score.faan} faan = **${r.score.basePoints} points**. ${r.selfDrawn ? 'Self-drawn, so each other player pays.' : `${players[r.from].name} discarded the winning tile and pays.`}`) }) : null];
          if (w === me) return h('div', {}, ...parts);
          return h('details.he-more', {}, h('summary', {}, 'How the score was worked out'), ...parts);
        })());
    } else {
      body.append(meiSays('The wall ran out and nobody won — a **draw** (流局). Nobody pays, and the dealer deals again.', { pose: 'tea', size: 84, compact: true }));
    }
    body.append(h('table.history', {}, h('tbody', {}, players.map((pl, q) => h('tr', {},
      h('td', { html: `<span class="zh">${WIND_ZH[pl.seatWind]}</span> ${esc(pl.name)}${q === me ? ' (you)' : ''}` }),
      h('td.d', { class: r.deltas[q] > 0 ? 'up' : r.deltas[q] < 0 ? 'down' : '' }, r.deltas[q] > 0 ? `+${r.deltas[q]}` : String(r.deltas[q])),
      h('td', {}, String(r.scores[q])))))));
    if (r.next) body.append(h('p.small.muted', {}, r.next.gameOver ? 'That was the last hand.' : r.next.dealerStays ? 'The dealer stays East for the next hand.' : `Next hand: ${players[r.next.dealer].name} becomes dealer (East).`));
    body.append(h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 650, margin: '.4rem 0' } }, 'See everyone\'s tiles'),
      ...players.map((pl, q) => h('div', { style: { margin: '.4rem 0' } }, h('div.small', { style: { fontWeight: 700 } }, pl.name),
        h('div.pick-hand', { style: { justifyContent: 'flex-start' }, html: r.hands[q].map((k) => tileSVG(k, { size: 30, depth: 'flat' })).join('') + (r.melds[q] || []).map((m) => meldHTML(m, 26)).join('') })))));
    body.append(h('p.small.muted', {}, 'The next hand starts when everyone at the table has tapped Ready.'));
    const title = r.type === 'win' ? `${r.winner === me ? 'You win!' : `${esc(players[r.winner].name)} wins`} · ${r.score?.faan ?? 0} faan` : 'Draw 流局';
    const md = modal(body, { title, wide: true, closeLabel: 'Look at the table', persistent: true, actions: [
      { label: r.next?.gameOver ? 'Ready — final results ›' : 'Ready for the next hand ›', primary: true, onClick: () => { readySent = r.handNumber; sendAct({ type: 'next' }); } }] });
    md.el.parentNode.classList.add('fam-end');
  }

  function showGameEnd() {
    if (endShown) return;
    endShown = true;
    document.querySelectorAll('.modal-back.fam-end').forEach((x) => x.remove());
    const v = msg.view, me = msg.seat;
    const scores = v.scores;
    const ranking = v.final?.ranking || [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a]);
    const place = ranking.indexOf(me) + 1;
    const winner = v.players[ranking[0]].name;
    const body = h('div', {},
      meiSays(place === 1 ? 'First place! The whole table bows to you. 恭喜!' : `${esc(winner)} takes first place. A fine game, all of you — shall we play again?`, { pose: place === 1 ? 'cheer' : 'tea', size: 84, compact: true }),
      h('table.history', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Place'), h('th', {}, 'Player'), h('th', {}, 'Score'))),
        h('tbody', {}, ranking.map((q, i) => h('tr', { style: q === me ? { fontWeight: 750 } : {} }, h('td', {}, ['1st', '2nd', '3rd', '4th'][i]), h('td', {}, `${v.players[q].name}${q === me ? ' (you)' : ''}`), h('td', {}, String(scores[q])))))),
      h('p.small.muted', {}, S.role === 'host' ? 'Play again with the same people: you go back to the table setup, and everyone stays connected.' : 'Waiting for the host to start another game. You can stay on this screen.'));
    if (place === 1) { const el = h('div.ms-stamp', { role: 'status' }, h('span.ms-seal', { html: sealSVG('和', 54) }), h('span.ms-text', { html: '<b>Family champion!</b><span>First place at the family table.</span>' })); document.body.append(el); setTimeout(() => el.classList.add('out'), 3600); setTimeout(() => el.remove(), 4200); }
    const md = modal(body, { title: 'Game over', wide: true, closeLabel: 'Close', persistent: true, actions: S.role === 'host'
      ? [{ label: 'Play again ›', primary: true, onClick: () => { S.host.newGame(); } }]
      : [{ label: 'Leave table', onClick: () => { endGuest(S); ctx.navigate('#/family'); } }] });
    md.el.parentNode.classList.add('fam-end');
  }

  const onResize = () => draw();
  window.addEventListener('resize', onResize);
  return {
    update,
    destroy() { alive = false; window.removeEventListener('resize', onResize); document.querySelectorAll('.modal-back').forEach((m) => m.remove()); },
  };
}

// test hook (Playwright checks only)
export const _debug = { get F() { return F; } };
