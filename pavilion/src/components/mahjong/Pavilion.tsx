import { useEffect, useState, type MouseEvent } from "react";
import { CAST, MOODS, SAYINGS, type Mood } from "@/mahjong/art";
import { unlockAudio } from "@/mahjong/audio";
import { GardenLayer } from "@/components/mahjong/GardenLayer";
import { TileFace } from "@/components/mahjong/TileFace";
import { Table } from "@/components/mahjong/Table";

type Screen = "arrive" | "seat" | "play" | "garden" | "lesson";

export type Boot = {
  screen: Screen;
  faan: 0 | 1 | 3;
  hands: 1 | 4;
  step: number;
  mood: Mood;
};

const STEPS = [
  {
    title: "Three families of tiles",
    body: "Characters are coins of account, dots are coins seen end-on, bamboo are the strings they were tied with. A tile’s number is its rank, one through nine.",
    rows: [
      ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8", "m9"],
      ["p1", "p5", "p9", "s1", "s5", "s9"],
    ],
  },
  {
    title: "Winds, dragons, flowers",
    body: "Winds and dragons are honours. A pung of dragons always scores. Flowers and seasons sit beside your hand — they are not part of a set, but your own flower is worth a faan.",
    rows: [
      ["wE", "wS", "wW", "wN", "dR", "dG", "dW"],
      ["f1", "f2", "n1", "n3"],
    ],
  },
  {
    title: "What you are building",
    body: "A complete hand is four sets and a pair. A chow is a run, a pung is three of a kind, a kong is four. You draw one tile and throw one tile, until the shape closes.",
    rows: [["m2", "m3", "m4"], ["dR", "dR", "dR"], ["s7", "s7"]],
  },
];

export function Pavilion({ boot }: { boot: Boot }) {
  const [screen, setScreen] = useState<Screen>(boot.screen);
  const [mood, setMood] = useState<Mood>(boot.mood);
  const [minFaan, setMinFaan] = useState(boot.faan);
  const [hands, setHands] = useState(boot.hands);
  const [step, setStep] = useState(boot.step);
  const [picked, setPicked] = useState<string | null>(null);
  const [saying, setSaying] = useState(0);
  const [tableLive, setTableLive] = useState(false);

  useEffect(() => {
    if (screen !== "play") return;
    setTableLive(true);
  }, [screen]);

  useEffect(() => {
    if (screen !== "garden") return;
    const id = window.setInterval(() => setSaying((n) => (n + 1) % SAYINGS.length), 14000);
    return () => window.clearInterval(id);
  }, [screen]);

  function enter(event: MouseEvent<HTMLAnchorElement>, next: Screen) {
    event.preventDefault();
    if (next === "play") setTableLive(true);
    setScreen(next);
    try {
      unlockAudio();
    } catch {
      /* sound is optional */
    }
  }

  return (
    <div className={screen === "arrive" ? "stage use-tall" : "stage"}>
      <GardenLayer mood={mood} />
      {screen === "arrive" ? (
        <main className="arrive">
          <section className="arrive-card">
            <div className="arrive-top">
              <img className="portrait" src={CAST[0].portrait} alt="Confucius, painted in lantern light" fetchPriority="high" />
              <div>
                <p className="eyebrow">Hong Kong · 香港麻雀</p>
                <h1 className="display">
                  Mahjong
                  <br />
                  <span className="zh">with Confucius</span>
                </h1>
              </div>
              <div className="couplet" aria-hidden="true">
                <span>竹影掃階塵不動</span>
                <span>月穿潭底水無痕</span>
              </div>
            </div>
            <p className="lede">
              Master Kong kept a pavilion in the middle of the lotus pond. Laozi, Zhuangzi and the Buddha are already seated.
              The cushion facing the bridge is yours.
            </p>
            <div className="row-actions">
              <a className="btn btn-primary" href="?screen=seat" onClick={(e) => enter(e, "seat")}>
                Take your seat
              </a>
              <a
                className="btn btn-ghost"
                href="?screen=lesson&step=0"
                onClick={(e) => {
                  setStep(0);
                  setPicked(null);
                  enter(e, "lesson");
                }}
              >
                A first lesson
              </a>
              <a className="btn btn-ghost" href="?screen=garden" onClick={(e) => enter(e, "garden")}>
                Sit in the garden
              </a>
            </div>
          </section>
        </main>
      ) : null}

      {screen === "seat" ? (
        <main className="sheet">
          <section className="panel">
            <p className="eyebrow">The table is laid</p>
            <h2 className="display display-sm">Who keeps the other seats</h2>
            <div className="sages">
              {CAST.slice(1).map((c) => (
                <figure className="sage" key={c.id}>
                  <img src={c.portrait} alt="" />
                  <figcaption>
                    <b>
                      {c.name} <span className="zh">{c.zh}</span>
                    </b>
                    <small>{c.line}</small>
                  </figcaption>
                </figure>
              ))}
            </div>
            <div>
              <p>Minimum faan</p>
              <div className="choice">
                {[
                  [0, "Chicken · 0"],
                  [1, "Learning · 1"],
                  [3, "Hong Kong · 3"],
                ].map(([n, label]) => (
                  <a
                    key={label}
                    className="btn btn-ghost"
                    href={`?screen=seat&faan=${n}&hands=${hands}`}
                    aria-pressed={minFaan === n}
                    onClick={(e) => {
                      e.preventDefault();
                      setMinFaan(n === 0 || n === 3 ? n : 1);
                    }}
                  >
                    {label}
                  </a>
                ))}
              </div>
            </div>
            <div>
              <p>How long to stay</p>
              <div className="choice">
                <a
                  className="btn btn-ghost"
                  href={`?screen=seat&faan=${minFaan}&hands=1`}
                  aria-pressed={hands === 1}
                  onClick={(e) => {
                    e.preventDefault();
                    setHands(1);
                  }}
                >
                  One hand
                </a>
                <a
                  className="btn btn-ghost"
                  href={`?screen=seat&faan=${minFaan}&hands=4`}
                  aria-pressed={hands === 4}
                  onClick={(e) => {
                    e.preventDefault();
                    setHands(4);
                  }}
                >
                  Four hands
                </a>
              </div>
            </div>
            <div className="row-actions">
              <a className="btn btn-primary" href={`?screen=play&faan=${minFaan}&hands=${hands}`} onClick={(e) => enter(e, "play")}>
                Begin
              </a>
              <a className="btn btn-ghost" href="?" onClick={(e) => enter(e, "arrive")}>
                Back
              </a>
            </div>
          </section>
        </main>
      ) : null}

      {screen === "play" ? (
        tableLive ? (
          <Table key={`${minFaan}-${hands}`} minFaan={minFaan} hands={hands} onLeave={() => setScreen("arrive")} />
        ) : (
          <main className="sheet">
            <section className="panel">
              <p className="eyebrow">The wall is built</p>
              <h2 className="display display-sm">Washing the tiles</h2>
              <p className="lede">The cushion facing the bridge is yours. The first hand begins in a moment.</p>
            </section>
          </main>
        )
      ) : null}

      {screen === "garden" ? (
        <main className="sheet">
          <section className="panel">
            <p className="eyebrow">靜坐 · no tiles</p>
            <div className="saying">
              <p className="zh">{SAYINGS[saying]?.zh}</p>
              <p className="lede">{SAYINGS[saying]?.en}</p>
              <p>{SAYINGS[saying]?.src}</p>
            </div>
            <div className="moods">
              {MOODS.map((m) => (
                <a
                  key={m.id}
                  className="btn btn-ghost"
                  href={`?screen=garden&mood=${m.id}`}
                  aria-pressed={mood === m.id}
                  onClick={(e) => {
                    e.preventDefault();
                    setMood(m.id);
                  }}
                >
                  {m.label} <span className="zh">{m.zh}</span>
                </a>
              ))}
            </div>
            <a className="btn btn-primary" href="?" onClick={(e) => enter(e, "arrive")}>
              Walk back
            </a>
          </section>
        </main>
      ) : null}

      {screen === "lesson" ? (
        <main className="sheet">
          <section className="panel">
            <div className="arrive-top">
              <img className="portrait" src={CAST[0].portrait} alt="" />
              <div>
                <p className="eyebrow">
                  Lesson {Math.min(step + 1, STEPS.length)} of {STEPS.length}
                  {step >= STEPS.length ? "" : ""}
                </p>
                <h2 className="display display-sm">{step < STEPS.length ? STEPS[step]?.title : "Try one question"}</h2>
              </div>
            </div>
            {step < STEPS.length ? (
              <>
                <p className="lede">{STEPS[step]?.body}</p>
                {STEPS[step]?.rows.map((row) => (
                  <div className="lesson-tiles" key={row.join()}>
                    {row.map((k, i) => (
                      <TileFace key={`${k}-${i}`} kind={k} size={46} labels />
                    ))}
                  </div>
                ))}
                <a className="btn btn-primary" href={`?screen=lesson&step=${Math.min(step + 1, STEPS.length)}`} onClick={(e) => { e.preventDefault(); setStep((n) => n + 1); }}>
                  Continue
                </a>
              </>
            ) : (
              <div className="quiz">
                <p className="lede">Which of these is a chow — a run of three in one suit?</p>
                <div className="lesson-tiles" aria-hidden="true">
                  <TileFace kind="s3" size={44} />
                  <TileFace kind="s4" size={44} />
                  <TileFace kind="s5" size={44} />
                </div>
                {[
                  ["Three South winds", "A pung, not a run. Three identical honours belong together, but they do not count in order."],
                  ["3, 4 and 5 of bamboo", "Yes. Same suit, consecutive ranks. That is a chow."],
                  ["East, South and West", "Winds do not form a run. Only the numbered suits do."],
                ].map(([label, why]) => (
                  <button
                    key={label}
                    className="btn btn-ghost"
                    type="button"
                    aria-pressed={picked === label}
                    onClick={() => setPicked(label ?? null)}
                  >
                    {label}
                    {picked === label ? <span className="lede"> {why}</span> : null}
                  </button>
                ))}
                <div className="row-actions">
                  <a
                    className={`btn btn-primary${picked === "3, 4 and 5 of bamboo" ? "" : " is-waiting"}`}
                    href="?screen=seat"
                    aria-disabled={picked !== "3, 4 and 5 of bamboo"}
                    onClick={(e) => {
                      if (picked !== "3, 4 and 5 of bamboo") {
                        e.preventDefault();
                        return;
                      }
                      enter(e, "seat");
                    }}
                  >
                    Sit down and play
                  </a>
                  <a className="btn btn-ghost" href="?" onClick={(e) => enter(e, "arrive")}>
                    Not yet
                  </a>
                </div>
              </div>
            )}
          </section>
        </main>
      ) : null}
    </div>
  );
}
