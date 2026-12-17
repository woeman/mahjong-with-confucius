import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Volume2, VolumeX } from "lucide-react";
import { botAction, bestDiscard } from "@/mahjong/ai.js";
import { CAST } from "@/mahjong/art";
import { playChime, playClack, playGong, readMuted, setMuted, unlockAudio } from "@/mahjong/audio";
import { createGame } from "@/mahjong/engine/game.js";
import { HK_RULES } from "@/mahjong/engine/rules/hk.js";
import { TileFace } from "@/components/mahjong/TileFace";

const HUMAN = 0;
const WIND: Record<string, string> = { wE: "East", wS: "South", wW: "West", wN: "North" };
const WIND_ZH: Record<string, string> = { wE: "東", wS: "南", wW: "西", wN: "北" };
const CALL: Record<string, string> = { pung: "碰", chow: "上", kong: "槓", win: "食糊" };

type Action = { type: string; tileId?: number; kind?: string; kinds?: string[]; tileIds?: number[]; addToPung?: boolean };
type TileObj = { id: number; kind: string };
type Meld = { type: string; kinds: string[]; concealed?: boolean };
type PlayerView = {
  name: string;
  seatWind: string;
  isDealer: boolean;
  score: number;
  melds: Meld[];
  bonus: TileObj[];
  discards: TileObj[];
  handCount: number;
};
type View = {
  phase: string;
  turn: number;
  roundWind: string;
  handNumber: number;
  minFaan: number;
  wallCount: number;
  hand: TileObj[];
  drawn: TileObj | null;
  players: PlayerView[];
  lastDiscard: { tile: TileObj; from: number } | null;
  claim: { mustRespond: boolean; from: number; tile: TileObj } | null;
  result: null | {
    type: string;
    text?: string;
    winner?: number;
    selfDrawn?: boolean;
    faan?: number;
    deltas?: number[];
    hands?: string[][];
    score?: { faan: number; summary?: string; items?: { id: string; name: string; zh: string; faan: number }[] };
    next?: { gameOver?: boolean };
  };
  final: null | { ranking: number[]; scores: number[] };
};
type Game = {
  state: {
    phase: string;
    turn: number;
    claim: { options: Record<number, Action[]>; responses: Record<number, Action>; tile: TileObj } | null;
    hands: TileObj[][];
  };
  view: (p: number) => View;
  legalActions: (p: number) => Action[];
  act: (p: number, a: Action) => unknown;
  eventsFor: (p: number) => { seq: number; type: string; text?: string; claim?: string; selfDrawn?: boolean }[];
  whyCannotWin: (p: number) => string | null;
};

type CreateGame = (opts: {
  rules?: unknown;
  seed?: number;
  players: { name: string; kind: string }[];
  options?: { minFaan?: number; maxHands?: number; length?: string };
}) => Game;

type Props = {
  minFaan: number;
  hands: number;
  onLeave: () => void;
};

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function Table({ minFaan, hands, onLeave }: Props) {
  const gameRef = useRef<Game | null>(null);
  if (!gameRef.current) {
    gameRef.current = (createGame as CreateGame)({
      rules: HK_RULES,
      seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0,
      players: CAST.map((c, i) => ({ name: i === 0 ? "You" : c.name, kind: i === 0 ? "human" : "ai" })),
      options: { minFaan, maxHands: hands, length: "east" },
    }) as Game;
  }
  const game = gameRef.current;
  const [rev, setRev] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hintId, setHintId] = useState<number | null>(null);
  const [openHands, setOpenHands] = useState(false);
  const [muted, setMute] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [note, setNote] = useState("The tiles are down. You are East — throw the one that does not belong.");
  const pumping = useRef(false);
  const alive = useRef(true);
  const seen = useRef(-1);

  useEffect(() => {
    setMute(readMuted());
    unlockAudio();
    alive.current = true;
    void pump();
    return () => {
      alive.current = false;
    };
    // The table owns one game for its whole life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ev = game.eventsFor(HUMAN).at(-1);
    if (!ev || ev.seq === seen.current) return;
    seen.current = ev.seq;
    if (ev.text) setNote(ev.text);
    if (ev.type === "discard") playClack();
    if (ev.type === "claim") {
      playChime();
      setFlash(CALL[ev.claim || "pung"] || "碰");
    }
    if (ev.type === "win") {
      playGong();
      setFlash(ev.selfDrawn ? "自摸" : "食糊");
    }
    if (ev.type === "exhaustiveDraw") setFlash("流局");
    if (ev.type === "kong") setFlash("槓");
  }, [rev, game]);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 1100);
    return () => window.clearTimeout(t);
  }, [flash]);

  async function pump() {
    if (pumping.current) return;
    pumping.current = true;
    try {
      while (alive.current) {
        const g = gameRef.current;
        if (!g) break;
        const st = g.state;
        if (st.phase === "handEnd" || st.phase === "gameEnd") break;
        if (st.phase === "turn" && st.turn === HUMAN) break;
        if (st.phase === "claim") {
          const claim = st.claim;
          const ai = [1, 2, 3].find((p) => claim?.options[p] && !claim.responses[p]);
          if (ai == null) break;
          const action = botAction(g, ai);
          if (!action) break;
          g.act(ai, action);
        } else if (st.phase === "turn") {
          const action = botAction(g, st.turn);
          if (!action) break;
          g.act(st.turn, action);
        } else break;
        setRev((n) => n + 1);
        await sleep(640);
      }
    } catch (err) {
      setNote(err instanceof Error ? err.message : "The table paused.");
    } finally {
      pumping.current = false;
      setRev((n) => n + 1);
    }
  }

  function humanAct(action: Action) {
    unlockAudio();
    try {
      game.act(HUMAN, action);
      setSelected(null);
      setHintId(null);
      setRev((n) => n + 1);
      void pump();
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That move is not allowed.");
    }
  }

  const view = game.view(HUMAN);
  const legal = game.legalActions(HUMAN);
  const myTurn = view.phase === "turn" && view.turn === HUMAN;
  const drawnId = view.drawn?.id ?? null;
  const concealed = view.hand.filter((t) => t.id !== drawnId);
  const win = legal.find((a) => a.type === "win");
  const kongs = legal.filter((a) => a.type === "kong");
  const claims = legal.filter((a) => a.type === "pung" || a.type === "chow" || a.type === "kong" || a.type === "win");
  const mustClaim = view.phase === "claim" && !!view.claim?.mustRespond;

  function onTile(id: number) {
    if (!myTurn) return;
    if (selected === id) {
      const discard = legal.find((a) => a.type === "discard" && a.tileId === id);
      if (discard) humanAct(discard);
      return;
    }
    setSelected(id);
  }

  function hint() {
    const pick = bestDiscard(game, HUMAN, legal);
    if (!pick?.tileId) {
      setNote("Nothing to throw just yet.");
      return;
    }
    setHintId(pick.tileId);
    setSelected(pick.tileId);
    setNote("Master Kong would let that one go.");
  }

  const across = 2;
  const right = 1;
  const left = 3;

  return (
    <div className="table-screen">
      <header className="topbar">
        <button className="icon-btn" type="button" onClick={onLeave} aria-label="Leave the table">
          <ArrowLeft size={18} />
        </button>
        <div className="brand-mini">
          <strong className="zh">麻雀</strong>
          <span>
            {WIND[view.roundWind]} round · hand {view.handNumber} · {view.minFaan} faan · {view.wallCount} in the wall
          </span>
        </div>
        <button
          className="icon-btn"
          type="button"
          aria-pressed={openHands}
          aria-label={openHands ? "Hide other hands" : "Show other hands"}
          onClick={() => setOpenHands((v) => !v)}
        >
          {openHands ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
        <button
          className="icon-btn"
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={() => {
            const next = !muted;
            setMute(next);
            setMuted(next);
            if (!next) unlockAudio();
          }}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </header>

      <div className="board">
        <Seat player={across} view={view} game={game} open={openHands} wide thinking={view.phase === "turn" && view.turn === across} />
        <div className="mid">
          <Seat player={left} view={view} game={game} open={openHands} thinking={view.phase === "turn" && view.turn === left} />
          <div className="river" aria-label="Discards">
            {[0, 1, 2, 3].map((p) => (
              <div className="river-col" key={p}>
                <p>
                  {p === 0 ? "You" : CAST[p]?.name} · {WIND_ZH[view.players[p]?.seatWind || ""] || ""}
                </p>
                {view.players[p]?.discards.map((t) => (
                  <TileFace
                    key={t.id}
                    kind={t.kind}
                    size={28}
                    highlighted={view.lastDiscard?.tile.id === t.id}
                    labels={false}
                  />
                ))}
              </div>
            ))}
          </div>
          <Seat player={right} view={view} game={game} open={openHands} thinking={view.phase === "turn" && view.turn === right} />
        </div>

        <section className="self">
          <MeldRow melds={view.players[0]?.melds || []} bonus={view.players[0]?.bonus || []} />
          <div className="hand">
            {concealed.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tile-btn${selected === t.id ? " up" : ""}${hintId === t.id ? " hint" : ""}`}
                onClick={() => onTile(t.id)}
                aria-label={t.kind}
              >
                <TileFace kind={t.kind} size={48} highlighted={selected === t.id} labels />
              </button>
            ))}
            {view.drawn ? (
              <>
                <span className="gap-draw" />
                <button
                  type="button"
                  className={`tile-btn${selected === view.drawn.id ? " up" : ""}${hintId === view.drawn.id ? " hint" : ""}`}
                  onClick={() => onTile(view.drawn!.id)}
                  aria-label={`Drawn tile ${view.drawn.kind}`}
                >
                  <TileFace kind={view.drawn.kind} size={48} highlighted={selected === view.drawn.id} labels />
                </button>
              </>
            ) : null}
          </div>
          <p className="teacher">
            {myTurn ? "Your turn. Lift a tile and discard it — or ask for a hint." : note}
          </p>
        </section>
      </div>

      <footer className="dock">
        {mustClaim ? (
          <>
            {claims.map((a, i) => (
              <button key={`${a.type}-${i}`} className="btn btn-primary" type="button" onClick={() => humanAct(a)}>
                {a.type === "win" ? "Mahjong" : a.type === "pung" ? "Pung 碰" : a.type === "kong" ? "Kong 槓" : `Chow ${a.kinds?.join(" ") || ""}`}
              </button>
            ))}
            <button className="btn btn-paper" type="button" onClick={() => humanAct({ type: "pass" })}>
              Pass
            </button>
          </>
        ) : view.phase === "handEnd" ? (
          <button className="btn btn-gold" type="button" onClick={() => humanAct({ type: "next" })}>
            {view.result?.next?.gameOver ? "See how the evening ended" : "Next hand"}
          </button>
        ) : view.phase === "gameEnd" ? (
          <button className="btn btn-gold" type="button" onClick={onLeave}>
            Leave the pavilion
          </button>
        ) : (
          <>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!myTurn || selected == null}
              onClick={() => {
                const discard = legal.find((a) => a.type === "discard" && a.tileId === selected);
                if (discard) humanAct(discard);
              }}
            >
              Discard
            </button>
            <button className="btn btn-gold" type="button" disabled={!win} onClick={() => win && humanAct(win)}>
              Mahjong
            </button>
            {kongs.map((k, i) => (
              <button key={i} className="btn btn-paper" type="button" onClick={() => humanAct(k)}>
                Kong
              </button>
            ))}
            <button className="btn btn-paper" type="button" disabled={!myTurn} onClick={hint}>
              Hint
            </button>
          </>
        )}
      </footer>

      {flash ? (
        <div className="flash" aria-hidden="true">
          <b className="zh">{flash}</b>
        </div>
      ) : null}

      {view.phase === "handEnd" && view.result ? (
        <Bill view={view} onNext={() => humanAct({ type: "next" })} />
      ) : null}
      {view.phase === "gameEnd" && view.final ? <Final view={view} onLeave={onLeave} /> : null}
    </div>
  );
}

function Seat({
  player,
  view,
  game,
  open,
  wide = false,
  thinking,
}: {
  player: number;
  view: View;
  game: Game;
  open: boolean;
  wide?: boolean;
  thinking: boolean;
}) {
  const info = view.players[player];
  const cast = CAST[player];
  if (!info || !cast) return null;
  const hidden = game.state.hands[player] || [];
  const body = (
    <>
      <img src={cast.portrait} alt="" />
      <div className="who">
        {wide ? (
          <b>
            {cast.name} <span className="zh">{cast.zh}</span>
          </b>
        ) : (
          <b className="zh">{cast.zh}</b>
        )}
        <span>
          {wide ? `${WIND[info.seatWind]} ` : ""}
          {WIND_ZH[info.seatWind]}
          {info.isDealer ? " · dealer" : ""} · {info.score}
        </span>
        {thinking ? <span className="thinking">Considering…</span> : <span>{info.handCount} tiles</span>}
      </div>
    </>
  );
  return (
    <div className={wide ? "opp-across" : "side"}>
      {body}
      <MeldRow melds={info.melds} bonus={info.bonus} tiny />
      {open ? (
        <div className="melds">
          {hidden.map((t) => (
            <TileFace key={t.id} kind={t.kind} size={26} labels={false} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MeldRow({ melds, bonus, tiny = false }: { melds: Meld[]; bonus: TileObj[]; tiny?: boolean }) {
  if (!melds.length && !bonus.length) return null;
  return (
    <div className="melds">
      {melds.map((m, i) => (
        <span key={i} className="melds" title={m.concealed ? "Concealed kong" : m.type}>
          {m.kinds.map((k, n) => (
            <TileFace key={n} kind={k} size={tiny ? 24 : 32} faceDown={!!m.concealed && n > 0} labels={false} />
          ))}
        </span>
      ))}
      {bonus.map((t) => (
        <TileFace key={t.id} kind={t.kind} size={tiny ? 24 : 32} labels={false} />
      ))}
    </div>
  );
}

function Bill({ view, onNext }: { view: View; onNext: () => void }) {
  const result = view.result;
  if (!result) return null;
  const won = result.type === "win";
  return (
    <div className="modal-back">
      <article className="bill">
        <p className="eyebrow">{won ? "A hand is complete" : "The wall is empty"}</p>
        <h2 className="zh">{won ? (result.selfDrawn ? "自摸" : "食糊") : "流局"}</h2>
        <p>{result.score?.summary || result.text}</p>
        {result.score?.items?.length ? (
          <ul>
            {result.score.items.map((it) => (
              <li key={it.id}>
                <span>
                  <span className="zh">{it.zh}</span> {it.name}
                </span>
                <b>{it.faan}</b>
              </li>
            ))}
          </ul>
        ) : null}
        {result.deltas ? (
          <ul>
            {result.deltas.map((d, i) => (
              <li key={i}>
                <span>{i === 0 ? "You" : CAST[i]?.name}</span>
                <b>{d > 0 ? `+${d}` : d}</b>
              </li>
            ))}
          </ul>
        ) : null}
        {result.hands ? (
          <div className="revealed">
            {result.hands.map((hand, i) => (
              <div key={i} className="melds">
                <span className="meta">{i === 0 ? "You" : CAST[i]?.name}</span>
                {hand.map((k, n) => (
                  <TileFace key={n} kind={k} size={28} labels={false} />
                ))}
              </div>
            ))}
          </div>
        ) : null}
        <p className="lede">Every tile is turned up. The evening can go on, or stop here.</p>
        <button className="btn btn-primary" type="button" onClick={onNext}>
          {view.result?.next?.gameOver ? "See how the evening ended" : "Next hand"}
        </button>
      </article>
    </div>
  );
}

function Final({ view, onLeave }: { view: View; onLeave: () => void }) {
  const ranking = view.final?.ranking || [];
  return (
    <div className="modal-back">
      <article className="bill">
        <p className="eyebrow">The pavilion grows quiet</p>
        <h2>How the evening went</h2>
        <ul>
          {ranking.map((p, i) => (
            <li key={p}>
              <span>
                {i + 1}. {p === 0 ? "You" : CAST[p]?.name}
              </span>
              <b>{view.final?.scores[p]}</b>
            </li>
          ))}
        </ul>
        <button className="btn btn-primary" type="button" onClick={onLeave}>
          Back to the gate
        </button>
      </article>
    </div>
  );
}
