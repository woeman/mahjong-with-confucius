// Phone-to-phone connection for family play (browser only).
//
// Uses PeerJS (src/vendor/peerjs, MIT) over WebRTC. The free public PeerJS service (0.peerjs.com)
// only introduces the phones to each other; the game itself then travels directly between them
// (or through PeerJS's free relay when two networks can't reach each other). No account, no server of ours.
// A room code like "KQTZ" becomes the host phone's address "mjconfucius-v1-KQTZ".
//
// For testing with your own PeerJS server: open the app once with ?peer=localhost:9000 (remembered on
// that device; ?peer=default goes back to the public service).

export const PREFIX = 'mjconfucius-v1-';
const BROKER_KEY = 'mahjong.peerBroker';

let loading = null;
export function loadPeerJS() {
  if (typeof window !== 'undefined' && window.peerjs?.Peer) return Promise.resolve(window.peerjs.Peer);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'src/vendor/peerjs/peerjs.min.js';
    s.onload = () => (window.peerjs?.Peer ? resolve(window.peerjs.Peer) : reject(new Error('PeerJS did not load')));
    s.onerror = () => { loading = null; reject(new Error('The connection code could not be loaded. Are you online?')); };
    document.head.append(s);
  });
  return loading;
}

function brokerOptions() {
  let spec = null;
  try {
    const q = new URLSearchParams(location.search).get('peer');
    if (q === 'default') localStorage.removeItem(BROKER_KEY);
    else if (q) localStorage.setItem(BROKER_KEY, q);
    spec = localStorage.getItem(BROKER_KEY);
  } catch { /* storage blocked */ }
  const opts = { debug: 1 };
  if (spec) {
    const m = spec.match(/^(https?:\/\/)?([^:/]+)(?::(\d+))?(\/.*)?$/);
    if (m) Object.assign(opts, { host: m[2], port: Number(m[3] || (m[1] === 'https://' ? 443 : 80)), path: m[4] || '/', secure: m[1] === 'https://' });
  }
  return opts;
}

/** Plain-English text for a PeerJS error. */
export function errorText(e) {
  const type = e?.type || '';
  if (type === 'peer-unavailable') return 'No table with that code is open. Check the letters, and that the host still has the table on screen.';
  if (type === 'unavailable-id') return 'That table code is still in use. Wait a few seconds and try again.';
  if (type === 'browser-incompatible') return 'This browser can\'t connect phones together. Try Safari or Chrome.';
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') return 'Couldn\'t reach the connection service. Check the phone is online and try again.';
  return e?.message || 'Something went wrong with the connection.';
}

function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, brokerOptions()) : new Peer(brokerOptions());
    const fail = (e) => { cleanup(); try { peer.destroy(); } catch { /* ignore */ } reject(e); };
    const ok = () => { cleanup(); resolve(peer); };
    const timer = setTimeout(() => fail(Object.assign(new Error('timeout'), { type: 'network' })), 15000);
    const cleanup = () => { clearTimeout(timer); peer.off('open', ok); peer.off('error', fail); };
    peer.on('open', ok);
    peer.on('error', fail);
  });
}

/** Wrap a PeerJS DataConnection as a small message link. */
function wrap(conn) {
  const fns = { message: new Set(), close: new Set() };
  let closed = false;
  const doClose = () => { if (closed) return; closed = true; for (const f of fns.close) f(); };
  conn.on('data', (d) => { for (const f of fns.message) { try { f(d); } catch (e) { console.error(e); } } });
  conn.on('close', doClose);
  conn.on('error', doClose);
  conn.peerConnection?.addEventListener?.('iceconnectionstatechange', () => {
    if (['failed', 'closed'].includes(conn.peerConnection.iceConnectionState)) doClose();
  });
  return {
    get open() { return conn.open && !closed; },
    send(msg) { try { if (conn.open) conn.send(msg); } catch (e) { console.warn('send failed', e); } },
    onMessage(f) { fns.message.add(f); },
    onClose(f) { fns.close.add(f); },
    close() { try { conn.close(); } catch { /* ignore */ } doClose(); },
  };
}

/**
 * Host: open the table under its code. onLink(link) is called for every phone that connects.
 * Retries for a while if the code is still held from before (e.g. the host page was reloaded).
 */
export async function openTable(code, { onLink, onStatus = () => {}, retryFor = 45000 } = {}) {
  const Peer = await loadPeerJS();
  const until = Date.now() + retryFor;
  let peer;
  for (;;) {
    try { peer = await openPeer(Peer, PREFIX + code); break; } catch (e) {
      if (e?.type === 'unavailable-id' && Date.now() < until) { onStatus('waiting-id'); await new Promise((r) => setTimeout(r, 3000)); continue; }
      throw e;
    }
  }
  let destroyed = false;
  peer.on('connection', (conn) => {
    conn.on('open', () => onLink(wrap(conn)));
  });
  peer.on('disconnected', () => {
    // lost the introduction service (not the players): reconnect so new phones can still find the table
    if (destroyed) return;
    onStatus('broker-lost');
    setTimeout(() => { if (!destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* try later */ } }, 2000);
  });
  peer.on('open', () => onStatus('open'));
  peer.on('error', (e) => { console.warn('[family] peer error', e.type, e); onStatus('error', e); });
  return { peer, close() { destroyed = true; try { peer.destroy(); } catch { /* ignore */ } } };
}

/** Player: connect to the table with this code. Resolves to { link, close } once the channel is open. */
export async function joinTable(code) {
  const Peer = await loadPeerJS();
  const peer = await openPeer(Peer);
  return new Promise((resolve, reject) => {
    const conn = peer.connect(PREFIX + code, { reliable: true }) // default 'binary' serialization: large messages (a full replay after a rejoin) are split into chunks;
    const timer = setTimeout(() => fail(Object.assign(new Error('timeout'), { type: 'peer-unavailable' })), 20000);
    const fail = (e) => { clearTimeout(timer); try { peer.destroy(); } catch { /* ignore */ } reject(e); };
    peer.on('error', (e) => { if (!conn.open) fail(e); });
    conn.on('open', () => {
      clearTimeout(timer);
      const link = wrap(conn);
      link.onClose(() => setTimeout(() => { try { peer.destroy(); } catch { /* ignore */ } }, 50));
      resolve({ link, close() { link.close(); try { peer.destroy(); } catch { /* ignore */ } } });
    });
  });
}

/** Keep the screen on while at the table (phones that support it). */
export function keepAwake() {
  let lock = null, on = true;
  const get = async () => { try { if (on && document.visibilityState === 'visible' && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch { /* not allowed */ } };
  const vis = () => { if (document.visibilityState === 'visible') get(); };
  document.addEventListener('visibilitychange', vis);
  get();
  return () => { on = false; document.removeEventListener('visibilitychange', vis); try { lock?.release(); } catch { /* ignore */ } };
}
