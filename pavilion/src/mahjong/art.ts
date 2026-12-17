import dusk from "@/assets/art/garden-dusk.jpg";
import night from "@/assets/art/garden-night.jpg";
import rain from "@/assets/art/garden-rain.jpg";
import dawn from "@/assets/art/garden-dawn.jpg";
import confucius from "@/assets/art/confucius.jpg";
import laozi from "@/assets/art/laozi.jpg";
import zhuangzi from "@/assets/art/zhuangzi.jpg";
import buddha from "@/assets/art/buddha.jpg";

export const GARDENS = { dusk, night, rain, dawn } as const;

export type Mood = "dusk" | "night" | "rain";

export const MOODS: { id: Mood; label: string; zh: string }[] = [
  { id: "dusk", label: "Golden hour", zh: "黃昏" },
  { id: "night", label: "Lantern night", zh: "夜" },
  { id: "rain", label: "Rain on the pond", zh: "雨" },
];

export type SeatId = "you" | "laozi" | "zhuangzi" | "buddha";

export const CAST: { id: SeatId; name: string; zh: string; portrait: string; line: string }[] = [
  {
    id: "you",
    name: "You",
    zh: "客",
    portrait: confucius,
    line: "The empty cushion is yours.",
  },
  {
    id: "laozi",
    name: "Laozi",
    zh: "老子",
    portrait: laozi,
    line: "He discards as if the tile were already gone.",
  },
  {
    id: "zhuangzi",
    name: "Zhuangzi",
    zh: "莊子",
    portrait: zhuangzi,
    line: "He smiles at tiles the way he smiles at arguments.",
  },
  {
    id: "buddha",
    name: "The Buddha",
    zh: "佛陀",
    portrait: buddha,
    line: "He lets the winning tile come, or not.",
  },
];

export const SAYINGS = [
  {
    zh: "知之為知之，不知為不知，是知也。",
    en: "To know what you know, and to know what you do not know — that is knowledge.",
    src: "Analects 2.17",
  },
  {
    zh: "學而時習之，不亦說乎。",
    en: "To learn, and then to practise it in season — is that not a pleasure?",
    src: "Analects 1.1",
  },
  {
    zh: "上善若水。",
    en: "The highest good is like water.",
    src: "Daodejing 8",
  },
  {
    zh: "天地與我並生，而萬物與我為一。",
    en: "Heaven and earth were born together with me, and the ten thousand things and I are one.",
    src: "Zhuangzi, Discussion on Making All Things Equal",
  },
  {
    zh: "應無所住而生其心。",
    en: "Let the mind arise without resting anywhere.",
    src: "Diamond Sutra",
  },
];
