import { ReactNode } from "react";
import { type EmptyKind, emptyArtUrl } from "./pixelArt";

/** An empty, loading or error state (P5): a small pixel vignette and a short line, never a blank box. */
export function EmptyState({ kind, tone, children }: { kind: EmptyKind; tone?: "glass" | "error"; children: ReactNode }) {
  const src = emptyArtUrl(kind);
  return (
    <div className={`empty-state${tone ? ` t-${tone}` : ""}`} role={tone === "error" ? "alert" : undefined}>
      {src && <img src={src} alt="" width={68} height={52} draggable={false} />}
      <p>{children}</p>
    </div>
  );
}
