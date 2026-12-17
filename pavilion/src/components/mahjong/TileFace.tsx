import { tileSVG } from "@/mahjong/tiles-svg.js";

type Props = {
  kind?: string;
  size?: number;
  faceDown?: boolean;
  highlighted?: boolean;
  labels?: boolean;
};

export function TileFace({ kind = "m1", size = 42, faceDown = false, highlighted = false, labels = false }: Props) {
  const html = tileSVG(kind, { size, faceDown, highlighted, labels, depth: true });
  return <span className="tile-face" dangerouslySetInnerHTML={{ __html: html }} />;
}
