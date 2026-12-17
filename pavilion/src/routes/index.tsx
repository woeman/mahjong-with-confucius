import { createFileRoute } from "@tanstack/react-router";
import { Pavilion, type Boot } from "@/components/mahjong/Pavilion";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const search = Route.useSearch() as Record<string, unknown>;
  return <Pavilion boot={toBoot(search)} />;
}

function toBoot(search: Record<string, unknown>): Boot {
  const screen = search.screen;
  const faan = Number(search.faan);
  const hands = Number(search.hands);
  const step = Number(search.step);
  const mood = search.mood;
  return {
    screen: screen === "seat" || screen === "play" || screen === "garden" || screen === "lesson" ? screen : "arrive",
    faan: faan === 0 || faan === 3 ? faan : 1,
    hands: hands === 4 ? 4 : 1,
    step: Number.isFinite(step) ? Math.max(0, Math.min(3, Math.floor(step))) : 0,
    mood: mood === "night" || mood === "rain" ? mood : "dusk",
  };
}
