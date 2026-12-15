import { ReactNode } from "react";
import { type EmptyKind, emptyArtPic } from "./pixelArt";

/** An empty, loading or error state (P5): a small pixel vignette and a short line, never a blank box. */
export function EmptyState({ kind, tone, children }: { kind: EmptyKind; tone?: "glass" | "error"; children: ReactNode }) {
  const { src, w, h } = emptyArtPic(kind);
  return (
    <div className={`empty-state${tone ? ` t-${tone}` : ""}`} role={tone === "error" ? "alert" : undefined}>
      {src && <img src={src} alt="" width={w * 2} height={h * 2} draggable={false} />}
      <p>{children}</p>
    </div>
  );
}
