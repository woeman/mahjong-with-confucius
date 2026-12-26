// ?watch=1[&style=lake|big|quick|garden][&tv=1][&chapter=n]: the game plays itself, for the TV channel or just to enjoy.
// Everything here is separate from the app: no profile, no saved game, no settings are read or written.
import { STYLES } from './programme.js';

const q = new URLSearchParams(location.search);
await new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./watch-kit.js', import.meta.url).href; s.dataset.game = 'mahjong-with-confucius'; s.onload = ok; s.onerror = no; document.head.append(s); });
const K = window.WatchKit;

/** Rotate through the styles, one after another, without writing anything to the device. */
function pickStyle() {
  const ids = Object.keys(STYLES);
  return STYLES[K.style] ? K.style : ids[Math.floor(Date.now() / 1000) % ids.length];
}

function shell() {
  const css = document.createElement('style');
  css.textContent = `
html,body{height:100%;margin:0;overflow:hidden;background:#000!important}
#garden{position:fixed;inset:0;width:100vw!important;height:100vh!important;height:100dvh!important;display:block;z-index:0}
body.watching::before{display:none!important}
.w-vig{position:fixed;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,transparent 52%,rgba(16,7,4,.44) 100%)}
.w-cap{position:fixed;left:4.6vw;bottom:6.4vh;max-width:min(66vw,1240px);z-index:99990;pointer-events:none;color:#fff6e2;opacity:0;transform:translateY(10px);transition:opacity 1.1s ease,transform 1.6s cubic-bezier(.2,.7,.2,1);text-shadow:0 1px 2px rgba(20,8,2,.85),0 0 26px rgba(20,8,2,.7)}
.w-cap.on{opacity:1;transform:none}
.w-cap.top{bottom:auto;top:6vh}
.w-cap .zh{display:block;font:700 clamp(21px,2.6vw,50px)/1.3 "MJ Serif TC","Noto Serif TC","Songti TC",serif;letter-spacing:.14em;margin:0 0 .18em}
.w-cap .en{display:block;font:italic 400 clamp(15px,1.45vw,28px)/1.38 Georgia,"Times New Roman",serif}
.w-cap .src{display:block;margin-top:.45em;font:500 clamp(11px,.86vw,16px)/1.3 Georgia,serif;letter-spacing:.08em;opacity:.82}
.w-cap.score .en{font-style:normal}
.w-call{position:fixed;z-index:99989;pointer-events:none;transform:translate(-50%,-50%);display:grid;justify-items:center;color:#ffe9b4;text-shadow:0 0 2px #5a0f08,0 2px 10px rgba(70,8,4,.95),0 0 44px rgba(190,40,20,.75);animation:wcall 1.7s cubic-bezier(.16,.9,.24,1) both}
.w-call b{font:800 clamp(52px,7.4vw,142px)/1 "MJ Serif TC","Noto Serif TC","Songti TC",serif}
.w-call i{font:italic 400 clamp(14px,1.35vw,26px)/1.2 Georgia,serif;letter-spacing:.06em;margin-top:.15em}
.w-call.big{animation-duration:2.7s}.w-call.big b{font-size:clamp(70px,11vw,212px);letter-spacing:.08em}
@keyframes wcall{0%{opacity:0;scale:1.65;filter:blur(8px)}16%{opacity:1;scale:1;filter:none}74%{opacity:1;scale:1.03}100%{opacity:0;scale:1.09}}
body.w-hold *{animation-play-state:paused!important}
@media (max-aspect-ratio:1/1){.w-cap{max-width:88vw}}`;
  document.head.append(css);
  document.body.classList.add('watching');
  document.getElementById('app')?.remove();
}

// outside the channel, any key, tap or stick goes back to the ordinary game
if (!K.tv) {
  const leave = () => location.replace(location.pathname + location.hash);
  setTimeout(() => { for (const ev of ['keydown', 'pointerdown', 'touchstart']) addEventListener(ev, leave, { once: true });
    setInterval(() => { for (const g of navigator.getGamepads?.() || []) if (g && (g.buttons.some((b) => b.pressed) || g.axes.some((a) => Math.abs(a) > 0.5))) leave(); }, 250); }, 400);
}

const id = pickStyle(), style = STYLES[id];
try {
  shell();
  await style.run({ K, id, style, chapter: K.chapter != null && style.chapters[K.chapter] ? K.chapter : null, scout: q.get('scout') });
  if (!K.done) K.ended();
} catch (e) { console.error(e); K.failed(e?.message || e); }

