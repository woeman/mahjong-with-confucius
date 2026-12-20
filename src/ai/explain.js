// Plain-English reasons for hints and for "why did that happen?".
// Templates use pronoun tokens so the same reasons work for the human ("you") and a bot ("they").

import { describe, WINDS } from '../engine/tiles.js';
import { KIND_INDEX, INDEX_KIND } from '../engine/index.js';
import { generalUkeire, handValue, tenpaiInfo, suitIdx, rankIdx, SUIT_LETTERS, threats, tileDanger } from './analysis.js';

const SUIT_NAMES = { m: 'Characters', p: 'Dots', s: 'Bamboo' };
const WIND_WORD = ['East', 'South', 'West', 'North'];
export const nm = (k) => describe(k).name;
/** Plural tile name: "Red Dragons", but "5 Dots", "3 Bamboo" and "1 Characters" stay as they are. */
const nms = (k) => { const n = nm(k); return /(s|Bamboo)$/.test(n) ? n : `${n}s`; };

const PRON = {
  you: { you: 'you', You: 'You', your: 'your', Your: 'Your', "you're": "you're", "You're": "You're", yourself: 'yourself', "you'd": "you'd", "You'd": "You'd", "you've": "you've" },
  they: { you: 'they', You: 'They', your: 'their', Your: 'Their', "you're": "they're", "You're": "They're", yourself: 'themselves', "you'd": "they'd", "You'd": "They'd", "you've": "they've" },
};
function fmt(str, who) {
  const p = PRON[who] || PRON.you;
  return str.replace(/\{([^}]+)\}/g, (m, k) => (p[k] !== undefined ? p[k] : m));
}

const plural = (n, w, pl = `${w}s`) => `${n} ${n === 1 ? w : pl}`;
function awayWords(s) {
  if (s < 0) return 'complete';
  if (s === 0) return 'ready (one tile from winning)';
  return `${plural(s, 'tile')} away from ready`;
}

/** "3 or 6 Dots", "Red Dragon or 5 Bamboo". */
export function kindsList(kinds) {
  if (!kinds.length) return 'nothing';
  const suits = new Set(kinds.map((k) => (k.length === 2 && 'mps'.includes(k[0]) ? k[0] : 'h')));
  if (suits.size === 1 && !suits.has('h')) {
    const rs = kinds.map((k) => k[1]);
    const last = rs.pop();
    return `${rs.length ? `${rs.join(', ')} or ` : ''}${last} ${SUIT_NAMES[kinds[0][0]]}`;
  }
  const names = kinds.map(nm);
  const last = names.pop();
  return names.length ? `${names.join(', ')} or ${last}` : last;
}
function runName(kinds) {
  return `${kinds.map((k) => k[1]).join('-')} ${SUIT_NAMES[kinds[0][0]]}`;
}

function honourRole(ctx, k) {
  const i = KIND_INDEX[k];
  if (i >= 31) return { label: 'dragon', v: 1 };
  const parts = [];
  if (k === ctx.seatWind) parts.push('seat wind');
  if (k === ctx.roundWind) parts.push('round wind');
  return { label: parts.join(' and '), v: ctx.value[i] };
}

function planName(plan) {
  if (!plan) return '';
  const s = SUIT_NAMES[plan[plan.length - 1]];
  if (plan.startsWith('flush')) return `a one-suit hand in ${s} (just ${s} plus winds and dragons: "Mixed one suit", 3 faan)`;
  if (plan.startsWith('pure')) return `All one suit in ${s} (7 faan)`;
  if (plan === 'pungs') return '"All pungs" (every set three of a kind, 3 faan)';
  return '';
}
function planShort(plan) {
  if (!plan) return '';
  const s = SUIT_NAMES[plan[plan.length - 1]];
  if (plan.startsWith('flush')) return `one-suit (${s})`;
  if (plan.startsWith('pure')) return `all-${s}`;
  if (plan === 'pungs') return 'all-pungs';
  return '';
}

function partWords(ctx, part) {
  const [kind, k] = part.label.split(':');
  switch (kind) {
    case 'mixedOneSuit': return 'Mixed one suit (3)';
    case 'allOneSuit': return 'All one suit (7)';
    case 'allPungs': return 'All pungs (3)';
    case 'pung': return `a ${nm(k)} pung (${ctx.value[KIND_INDEX[k]]})`;
    case 'pair': return `{your} pair of ${nms(k)}, if it becomes a pung`;
    case 'concealedHand': return 'a concealed hand (1)';
    case 'flowers': return ctx.bonus.length ? `{your} flowers (${part.faan})` : 'no flowers (1)';
    default: return null;
  }
}
function faanSources(ctx, hv) {
  const parts = (hv.faanParts || []).filter((p) => p.label !== 'selfDrawn').map((p) => partWords(ctx, p)).filter(Boolean);
  return parts;
}

function readyText(ctx, t, who) {
  const kinds = t.waits.filter((w) => w.left > 0).map((w) => w.kind);
  const left = t.waits.reduce((s, w) => s + w.left, 0);
  if (!t.waits.length) return fmt("{You're} ready, but every tile {you} need is already used up — consider changing {your} wait.", who);
  if (!left) return fmt(`{You're} ready for ${kindsList(t.waits.map((w) => w.kind))}, but all of them are already visible — this wait can't win.`, who);
  let s = fmt(`{You're} ready! {You're} waiting on ${kindsList(kinds)} (${plural(left, 'tile')} left that {you} can't see).`, who);
  const okD = t.waits.filter((w) => w.left && w.discardFaan >= ctx.minFaan);
  const okS = t.waits.filter((w) => w.left && w.selfFaan >= ctx.minFaan);
  if (!okD.length && okS.length) s += fmt(` But winning on someone's discard would be worth less than ${ctx.minFaan} faan, so {you'd} have to draw it {yourself}.`, who);
  else if (!okD.length && !okS.length) s += fmt(` But that win would be worth less than the ${ctx.minFaan} faan this table needs, so {you} can't win with it yet.`, who);
  else {
    const f = Math.round(Math.min(...okD.map((w) => w.discardFaan)));
    s += ` That win would be worth at least ${f} faan.`;
  }
  return s;
}

function progressText(ctx, c, melds, hv, who) {
  if (hv.general === 0) {
    const t = hv.tenpai || tenpaiInfo(ctx, c, melds);
    return readyText(ctx, t, who);
  }
  const u = generalUkeire(ctx, c, melds);
  return fmt(`After this {you're} ${awayWords(u.shanten)}, with ${plural(u.total, 'tile')} {you} can't see yet that would help.`, who);
}

function valueText(ctx, hv, who) {
  if (hv.plan === 'ready') return null;
  const src = faanSources(ctx, hv).map((x) => fmt(x, who));
  if (hv.plan && hv.plan !== 'free') {
    return fmt(`To reach the ${ctx.minFaan} faan this table needs, {you're} aiming for ${planName(hv.plan)}.`, who);
  }
  if (hv.faan + 0.01 < ctx.minFaan) {
    return fmt(`{Your} hand doesn't have ${ctx.minFaan} faan yet (this table's minimum) — look for dragon or wind pungs, or a one-suit hand.`, who);
  }
  if (src.length) return `The ${ctx.minFaan} faan needed to win should come from ${joinAnd(src)}.`;
  return null;
}
const joinAnd = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

function threatName(ctx, q) {
  const pl = ctx.view.players[q];
  return `${pl.name} (${WIND_WORD[WINDS.indexOf(pl.seatWind)] || ''})`;
}

const SAFE_WHY = {
  genbutsu: (n) => `${n} threw one away earlier, so they are very unlikely to be waiting for it`,
  passed: (n) => `${n} just let one go by without winning on it`,
  allVisible: () => 'all the other copies are already on the table, so nobody can be waiting for it',
  lastHonour: () => '3 of them are already out, so almost nobody can still use it',
  suji: (n) => 'the tile three away from it has already been discarded, so a simple two-sided wait on it is unlikely',
  halfSuji: () => 'a tile three away from it is already discarded, which makes it a little safer',
  offFlush: (n, ctx, th) => `${n} seems to be collecting ${SUIT_NAMES[SUIT_LETTERS[th.flushSuit]]}, and this is a different suit`,
  noChance: () => 'the tiles next to it are all used up, so it can hardly complete anyone\'s run',
};

// ---------------------------------------------------------------------------
// Reasons per decision

function discardReasons(view, top, ctx, who, ranked) {
  const { i, hv } = top.info;
  const k = INDEX_KIND[i];
  const c = ctx.counts;
  const after = c.slice(); after[i]--;
  const out = [];
  // Was this chosen for safety?
  const offenceBest = (ranked || []).filter((r) => r.info.kind === 'discard').reduce((b, r) => (!b || r.info.hv.value > b.info.hv.value ? r : b), null);
  const dg = top.info.danger;
  if (offenceBest && offenceBest.info.i !== i && offenceBest.info.hv.value > hv.value + 0.005 && offenceBest.info.danger?.loss > (dg?.loss || 0) + 0.004) {
    const opp = offenceBest.info.danger.top;
    const ths = threats(ctx, 'hard');
    const th = ths.find((t) => t.q === opp.q);
    const td = th ? tileDanger(ctx, i, th) : null;
    const n = threatName(ctx, opp.q);
    const why = td && SAFE_WHY[td.why] ? SAFE_WHY[td.why](n, ctx, th) : 'it is one of the safest tiles to let go';
    const shown = opp.melds ? ` (${plural(opp.melds, 'set')} on show)` : '';
    out.push(fmt(`Play safe: ${n} looks close to winning${shown}, and the ${nm(k)} is a safe tile because ${why}.`, who));
    if (hv.general >= 2) out.push(fmt(`{Your} own hand is still ${awayWords(hv.general)}, so stopping someone else winning matters more than chasing {your} win.`, who));
    else out.push(fmt(`Throwing the ${nm(INDEX_KIND[offenceBest.info.i])} would help {your} hand a little more, but it is risky.`, who));
    return out;
  }
  out.push(tileWhy(ctx, c, i, hv, who));
  out.push(progressText(ctx, after, ctx.melds, hv, who));
  const v = valueText(ctx, hv, who);
  if (v) out.push(v);
  return out.filter(Boolean).slice(0, 3);
}

/** Why this tile is the least useful one. */
function tileWhy(ctx, c, i, hv, who) {
  const k = INDEX_KIND[i];
  const name = nm(k);
  const plan = hv.plan;
  if (i >= 27) {
    const out = c[i] - 1; // copies left in hand after the discard
    if (c[i] === 1) {
      const vis = ctx.visible[i];
      let s = `{You} have only one ${name}`;
      if (vis) s += `, and ${vis} of the other three ${vis === 1 ? 'is' : 'are'} already out`;
      s += '. Honour tiles can\'t form a chow';
      const role = honourRole(ctx, k);
      if (role.v) s += `; a ${name} pung would be worth ${role.v} faan, but {you'd} need two more`;
      else if (i < 31) s += ", and it's not {your} seat wind or the round wind";
      return fmt(`${s}.`, who);
    }
    if (out >= 1 && plan !== 'pungs') return fmt(`{Your} ${nms(k)} are unlikely to grow into a pung (${4 - ctx.visible[i] - c[i]} left unseen), so breaking them up costs little.`, who);
  }
  if (plan && (plan.startsWith('flush') || plan.startsWith('pure'))) {
    const s = SUIT_LETTERS.indexOf(plan[plan.length - 1]);
    if (suitIdx(i) !== s && (plan.startsWith('pure') || i < 27)) {
      return fmt(`{You're} collecting ${SUIT_NAMES[SUIT_LETTERS[s]]} for ${planName(plan)}, and the ${name} ${i >= 27 ? 'is an honour' : `is ${SUIT_NAMES[k[0]]}`}.`, who);
    }
  }
  if (i < 27) {
    const r = rankIdx(i);
    const has = (d) => r + d >= 1 && r + d <= 9 && c[i + d] > 0;
    if (c[i] === 1 && !has(-2) && !has(-1) && !has(1) && !has(2)) return fmt(`The ${name} has no neighbours in {your} hand, so it isn't helping build a set.`, who);
    if (c[i] === 1 && (r === 1 || r === 9) && !(has(r === 1 ? 1 : -1) && has(r === 1 ? 2 : -2))) {
      return fmt(`A ${r} can only be part of one run (${r === 1 ? '1-2-3' : '7-8-9'}), so the ${name} is less flexible than a middle tile.`, who);
    }
    if (c[i] >= 2) return fmt(`{You} have more pairs than {you} need; letting go of one ${name} keeps the better shapes.`, who);
  }
  return fmt(`Of all {your} tiles, the ${name} helps {your} hand the least.`, who);
}

function claimReasons(view, top, ctx, who) {
  const e = top.info;
  const a = top.action;
  const k = view.claim?.tile?.kind ?? view.lastDiscard?.tile?.kind;
  const out = [];
  const role = k && KIND_INDEX[k] >= 27 ? honourRole(ctx, k) : { v: 0 };
  if (a.type === 'pung' || a.type === 'kong') {
    const verb = a.type === 'pung' ? 'Pung' : 'Kong';
    if (role.v) out.push(fmt(`${verb} the ${nm(k)}: a ${role.label} ${a.type} is worth ${role.v} faan, and {you} need ${ctx.minFaan} faan to win at this table.`, who));
    else if (a.type === 'kong') out.push(fmt(`Kong the ${nm(k)}: four of a kind counts as a set, and {you} get a bonus tile from the back of the wall.`, who));
    else out.push(fmt(`Pung the ${nm(k)}: with {your} two ${nms(k)} it makes a set of three.`, who));
  } else if (a.type === 'chow') {
    const own = [...a.kinds]; own.splice(own.indexOf(k), 1);
    out.push(fmt(`Chow ${runName(a.kinds)}: the ${nm(k)} completes a run with {your} ${own.map((x) => x[1]).join(' and ')}.`, who));
  }
  const nowS = e.now.general, afterS = e.after.general;
  if (afterS === 0 && e.after.tenpai) out.push(readyText(ctx, e.after.tenpai, who).replace(/^\{?(You're|They're) ready!/, '$1 ready right away!'));
  else if (afterS < nowS) out.push(fmt(`It takes {you} from ${awayWords(nowS)} to ${awayWords(afterS)}.`, who));
  else out.push(fmt(`{You} stay ${awayWords(afterS)}, but the set makes {your} hand worth more.`, who));
  if (!ctx.claimed && a.type !== 'kong') {
    const src = faanSources(ctx, e.after).map((x) => fmt(x, who));
    out.push(fmt(`Claiming shows {your} tiles, so {you} lose the concealed-hand faan${src.length ? `; {your} faan can still come from ${joinAnd(src)}` : ''}.`, who));
  } else if (e.after.plan && e.after.plan !== 'free' && e.after.plan !== 'ready') {
    out.push(fmt(`It fits {your} plan: ${planName(e.after.plan)}.`, who));
  }
  return out.slice(0, 3);
}

function passReasons(view, top, ctx, who) {
  const { now, claims } = top.info;
  const k = view.claim?.tile?.kind;
  const out = [];
  if (!claims || !claims.length) {
    out.push(fmt(`There's nothing useful {you} can do with the ${k ? nm(k) : 'tile'}.`, who));
    return out;
  }
  const best = claims.reduce((b, e) => (!b || e.after.value > b.after.value ? e : b), null);
  const what = best.action.type === 'chow' ? `chowing ${runName(best.action.kinds)}` : `${best.action.type === 'pung' ? 'punging' : 'konging'} the ${nm(k)}`;
  if (best.after.general > now.general) out.push(fmt(`${cap(what)} would leave {you} further from ready.`, who));
  else if (best.after.general === now.general && best.action.type !== 'kong') out.push(fmt(`${cap(what)} wouldn't bring {you} any closer to ready.`, who));
  else if (!ctx.claimed && best.after.faan < ctx.minFaan) out.push(fmt(`{Your} hand is concealed, which is worth 1 faan. ${cap(what)} would show {your} tiles and leave {your} hand short of the ${ctx.minFaan} faan this table needs.`, who));
  else if (now.plan && now.plan !== 'free' && best.after.plan !== now.plan && best.after.plan !== 'ready') out.push(fmt(`${cap(what)} would spoil {your} ${planShort(now.plan)} plan.`, who));
  else if (best.after.feas < 1) out.push(fmt(`${cap(what)} would leave {your} hand short of the ${ctx.minFaan} faan this table needs.`, who));
  else out.push(fmt(`${cap(what)} would help only a little — not enough to be worth showing {your} tiles.`, who));
  out.push(fmt(`{You're} ${awayWords(now.general)} as {you} are.`, who));
  const v = valueText(ctx, now, who);
  if (v) out.push(v);
  return out.slice(0, 3);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function winReasons(view, top, ctx, who, rules) {
  const sc = top.info.score;
  const out = [];
  if (sc && sc.valid) {
    const items = sc.items.map((x) => `${x.name} ${x.faan}`).join(', ');
    const min = ctx ? ctx.minFaan : (view.minFaan ?? 3);
    out.push(fmt(`{Your} hand is complete! It's worth ${plural(sc.faan, 'faan', 'faan')} (${items}) — enough for this table's ${min}-faan minimum.`, who));
  } else out.push(fmt('{Your} hand is complete and worth enough faan — declare the win!', who));
  if (view.phase === 'claim' && view.claim) {
    const from = view.players[view.claim.from];
    out.push(`${from?.name || 'The discarder'} discarded the winning tile, so they pay.`);
  } else out.push(fmt('{You} drew the winning tile {yourself} (self-drawn), so everyone pays.', who));
  return out;
}

function turnKongReasons(view, top, ctx, who) {
  const a = top.action;
  const k = a.kind;
  const out = [];
  if (a.addToPung) out.push(fmt(`Add the ${nm(k)} to {your} pung to make a kong: {you} draw a bonus tile from the back of the wall.`, who));
  else out.push(fmt(`Declare a concealed kong of ${nm(k)}: four of a kind counts as a set, {you} draw a bonus tile, and {your} hand stays concealed.`, who));
  const role = KIND_INDEX[k] >= 27 ? honourRole(ctx || { seatWind: view.seatWind, roundWind: view.roundWind, value: [] }, k) : { v: 0 };
  if (role.v) out.push(`A ${role.label} kong is worth ${role.v} faan, like a pung.`);
  if (a.addToPung) out.push('There is a small risk: someone waiting on that tile could "rob" the kong to win.');
  return out;
}

function easyReasons(view, top, ctx, who) {
  const info = top.info;
  const a = top.action;
  if (a.type === 'discard') {
    const k = a.kind;
    if (KIND_INDEX[k] >= 27 && ctx.counts[KIND_INDEX[k]] === 1) return [fmt(`{You} had only one ${nm(k)}, and a lone honour tile can't make a run.`, who)];
    return [fmt(`The ${nm(k)} didn't seem to fit with {your} other tiles.`, who)];
  }
  if (a.type === 'pung') return [fmt(`{You} had two ${nms(view.claim.tile.kind)}, so {you} took the third to make a set.`, who)];
  if (a.type === 'chow') return [fmt(`The ${nm(view.claim.tile.kind)} completed a run of three.`, who)];
  if (a.type === 'kong') return [fmt('Four of a kind makes a kong, with a bonus tile from the wall.', who)];
  if (a.type === 'pass') return [fmt('{You} decided the tile wasn\'t worth claiming.', who)];
  void info;
  return [];
}

/** Reasons (array of strings) for a ranked entry. */
export function reasonsFor(view, top, ctx, rules, { level = 'hard', you = false, ranked = null } = {}) {
  const who = you ? 'you' : 'they';
  try {
    const kind = top.info?.kind;
    if (kind === 'win') return winReasons(view, top, ctx, who, rules);
    if (kind === 'next') return ['The hand is over — start the next one.'];
    if (kind === 'single') return [];
    if (!ctx) return easyReasons(view, top, { counts: countsOf(view) }, who);
    if (top.info.easy) return easyReasons(view, top, ctx, who);
    if (kind === 'discard') return discardReasons(view, top, ctx, who, ranked);
    if (kind === 'claim') return claimReasons(view, top, ctx, who);
    if (kind === 'pass') return passReasons(view, top, ctx, who);
    if (kind === 'turnKong') return turnKongReasons(view, top, ctx, who);
  } catch (e) { /* fall through */ }
  return [fmt('This looked like the best choice for {your} hand.', who)];
}
function countsOf(view) {
  const c = new Array(34).fill(0);
  for (const t of view.hand) { const i = KIND_INDEX[t.kind]; if (i !== undefined) c[i]++; }
  return c;
}

/** The next best 1–2 options, each with why it is slightly worse. */
export function alternativesFor(view, top, ranked, ctx, rules) {
  const alts = [];
  for (const r of ranked) {
    if (r === top || alts.length >= 2) continue;
    if (r.info.kind === 'other' || r.info.kind === 'next') continue;
    if (top.info.kind === 'win') break; // nothing beats winning
    const reasons = compareReasons(view, top, r, ctx);
    alts.push({ action: r.action, reasons, note: `${actionLabel(r.action, view)}: ${reasons[0] || 'almost as good'}` });
  }
  return alts;
}

function actionLabel(a, view) {
  if (a.type === 'discard') return `Discard ${nm(a.kind)}`;
  if (a.type === 'pass') return 'Pass';
  if (a.type === 'chow') return `Chow ${runName(a.kinds)}`;
  if (a.type === 'pung') return `Pung ${nm(view.claim?.tile?.kind || '')}`;
  if (a.type === 'kong') return `Kong ${nm(a.kind || view.claim?.tile?.kind)}`;
  if (a.type === 'win') return 'Win';
  return cap(a.type);
}

function compareReasons(view, top, alt, ctx) {
  const A = alt.info, T = top.info;
  const out = [];
  if (A.kind === 'discard' && T.kind === 'discard') {
    const ta = T.hv, aa = A.hv;
    const name = nm(A.tile);
    if (aa.general > ta.general) out.push(`Throwing the ${name} would leave you further from ready (${awayWords(aa.general)}).`);
    else if (A.danger?.loss > T.danger?.loss + 0.004 && aa.value >= ta.value) {
      const opp = A.danger.top;
      out.push(`The ${name} is riskier: ${threatName(ctx, opp.q)} might be waiting for it.`);
    } else if (aa.plan !== ta.plan && ta.plan !== 'free' && ta.plan !== 'ready' && (aa.plan === 'free' || aa.plan === 'ready')) {
      out.push(`Throwing the ${name} would give up on ${planName(ta.plan)}.`);
    } else {
      const ua = generalUkeire(ctx, minus1(ctx.counts, A.i), ctx.melds).total;
      const ut = generalUkeire(ctx, minus1(ctx.counts, T.i), ctx.melds).total;
      if (aa.general === 0 && ta.general === 0) {
        const la = aa.tenpai?.uD ?? 0, lt = ta.tenpai?.uD ?? 0;
        out.push(la < lt ? `Throwing the ${name} also makes you ready, but with fewer winning tiles (${la} instead of ${lt}).`
          : `Throwing the ${name} also makes you ready, but the win would be worth less or be harder to get.`);
      } else if (ua < ut) out.push(`Throwing the ${name} keeps you ${awayWords(aa.general)} too, but fewer tiles would help (${ua} instead of ${ut}).`);
      else if (aa.faan < ta.faan) out.push(`Throwing the ${name} is about as quick, but your hand would be worth less.`);
      else out.push(`Throwing the ${name} is nearly as good — it's a close call.`);
    }
  } else if (A.kind === 'pass') {
    out.push('Passing keeps your hand concealed, but claiming gets you closer to winning.');
  } else if (A.kind === 'claim') {
    if (A.after.general >= A.now.general && A.action.type !== 'kong') out.push(`${actionLabel(A.action, view)} wouldn't bring you closer to ready.`);
    else if (A.after.feas < 1) out.push(`${actionLabel(A.action, view)} would leave your hand short of the ${ctx.minFaan} faan needed.`);
    else out.push(`${actionLabel(A.action, view)} would help a little, but not as much.`);
  } else if (A.kind === 'turnKong') {
    out.push(`Declaring the kong of ${nm(alt.action.kind)} is possible, but would break up a better shape.`);
  } else if (A.kind === 'discard' && T.kind === 'turnKong') {
    out.push(`Discarding the ${nm(A.tile)} is fine too, but the kong gives you a free extra tile.`);
  }
  return out.length ? out : ['It is a reasonable choice, just slightly less useful.'];
}
const minus1 = (c, i) => { const r = c.slice(); r[i]--; return r; };

/** One-paragraph explanation of a ranked decision. self: the view belongs to the actor. */
export function explainFor(view, top, ctx, rules, { level = 'hard', ranked = null, self = true } = {}) {
  const who = 'they';
  const name = view.players[view.me]?.name || 'This player';
  const a = top.action;
  const k = a.kind || view.claim?.tile?.kind;
  let head;
  switch (a.type) {
    case 'discard': head = `${name} discarded the ${nm(a.kind)}.`; break;
    case 'pung': head = `${name} punged the ${nm(k)}.`; break;
    case 'kong': head = `${name} declared a kong of ${nm(k)}.`; break;
    case 'chow': head = `${name} chowed ${runName(a.kinds)}.`; break;
    case 'pass': head = `${name} passed on the ${k ? nm(k) : 'tile'}.`; break;
    case 'win': head = `${name} declared a win!`; break;
    default: head = `${name} chose "${a.type}".`;
  }
  const reasons = reasonsFor(view, top, ctx, rules, { level, you: false, ranked });
  void self;
  return [head, ...reasons].join(' ');
}

/** Explanation of another player's action from public information only. */
export function publicExplanation(view, action, player, rules) {
  const pl = view.players[player];
  const name = pl ? `${pl.name} (${WIND_WORD[WINDS.indexOf(pl.seatWind)] || ''})` : 'That player';
  const k = action.kind || view.claim?.tile?.kind || view.lastDiscard?.tile?.kind;
  const min = view.minFaan ?? rules?.options?.minFaan ?? 3;
  const n = pl ? pl.melds.length : 0;
  const warn = n >= 3 ? ` With ${n} sets on show they may be close to winning — be careful what you discard.` : '';
  const valueRole = (kind) => {
    if (!kind || KIND_INDEX[kind] < 27) return null;
    if (KIND_INDEX[kind] >= 31) return 'dragon';
    if (pl && kind === pl.seatWind) return 'seat wind';
    if (kind === view.roundWind) return 'round wind';
    return null;
  };
  switch (action.type) {
    case 'discard': {
      const i = KIND_INDEX[k];
      let why;
      if (i >= 27) why = 'Lone honour tiles are often thrown early because they can\'t make a run.';
      else if (rankIdx(i) === 1 || rankIdx(i) === 9) why = '1s and 9s are less flexible than middle tiles, so they are often let go.';
      else why = 'It probably didn\'t fit the sets they are building.';
      const others = view.players.filter((p, q) => q !== player && p.melds.length >= 3 && p.discards.some((d) => d.kind === k));
      if (others.length) why = `It may be a safe tile: ${others[0].name} has ${others[0].melds.length} sets on show and already threw one away.`;
      return `${name} discarded the ${nm(k)}. ${why}`;
    }
    case 'pung': {
      const r = valueRole(k);
      return `${name} punged the ${nm(k)}: they had two in their hand and took the third to make a set.`
        + (r ? ` A ${r} pung is worth 1 faan — a big help toward the ${min} faan needed to win.` : '') + warn;
    }
    case 'kong': return `${name} made a kong of ${nm(k)} — four of a kind — and drew a bonus tile from the back of the wall.${warn}`;
    case 'chow': return `${name} chowed ${runName(action.kinds)}: only the player right after the discarder may chow, to complete a run of three.${warn}`;
    case 'pass': return `${name} passed: claiming probably didn't fit their hand, or they wanted to keep it concealed (worth 1 faan).`;
    case 'win': return `${name} won!${view.result?.text ? ` ${view.result.text}` : ''}`;
    default: return `${name} chose "${action.type}".`;
  }
}
