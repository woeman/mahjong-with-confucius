import { useEffect, useState } from "react";
import { GARDENS, type Mood } from "@/mahjong/art";

export function GardenLayer({ mood }: { mood: Mood }) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLive(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <>
      <div className={live ? "garden-stack live" : "garden-stack"} aria-hidden="true">
        <img
          className={mood === "dusk" ? "wide on" : "wide"}
          src={GARDENS.dusk}
          alt=""
          fetchPriority="high"
        />
        <img className={mood === "night" ? "wide on" : "wide"} src={GARDENS.night} alt="" />
        <img className={mood === "rain" ? "wide on" : "wide"} src={GARDENS.rain} alt="" />
        <img className="tall" src={GARDENS.dawn} alt="" />
      </div>
      <div className="garden-veil" />
      <div className="grain" />
    </>
  );
}