import { useEffect, useState } from "react";
import type { Word, ViralReelConfig } from "../lib/assGenerator";
import { stamp } from "../lib/assGenerator";
import { YouTubePreview } from "./YouTubePreview";
import { Play, CheckCircle2 } from "lucide-react";

const parts = {
  hook: ["Hook", 25],
  standalone: ["Stands alone", 20],
  payoff: ["Payoff", 20],
  energy: ["Energy", 15],
  specifics: ["Specifics", 10],
  ending: ["Ending", 10],
} as const;
export function Moment({
  clip: c,
  number,
  words,
  toggle,
  video,
  source,
}: {
  clip: ViralReelConfig;
  number: number;
  words: Word[];
  toggle: () => void;
  video: string;
  source: string;
}) {
  const score =
    c.scores && Object.values(c.scores).reduce((sum, x) => sum + x, 0);
  const lines = words
    .filter((w) => w.end > c.startTime && w.start < c.endTime)
    .map((w) => w.text)
    .join(" ");
  const [watch, show] = useState(false);
  return (
    <article className={"card mt-4 " + (c.selected ? "selected" : "")}>
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <label className="row !mt-0 cursor-pointer !text-base flex-1">
          <input type="checkbox" checked={c.selected} onChange={toggle} />#
          {number} {c.topic}
        </label>
        {score !== undefined && (
          <span className={"rating " + (score < 70 ? "maybe" : "")}>
            {score}/100 · {score < 70 ? "Maybe" : "Recommended"}
          </span>
        )}
      </div>
      <p className="link mt-3 font-semibold">
        {stamp(c.startTime)} – {stamp(c.endTime)} ·{" "}
        {(c.endTime - c.startTime).toFixed(1)}s{" "}
        {c.peak !== undefined && <> · Audio peak at {stamp(c.peak)}</>}
      </p>
      <h3 className="mt-3">{c.hookText}</h3>
      <p className="my-2">{c.whyItWorks}</p>
      <p className="muted">
        {c.scriptureRef} · {c.dramatizedLabel}
      </p>
      {c.scores && (
        <div className="criteria">
          {Object.entries(c.scores).map(([k, v]) => {
            const [name, max] = parts[k as keyof typeof parts];
            return (
              <div key={k}>
                <div className="flex justify-between gap-3">
                  <span>{name}</span>
                  <b>
                    {v}/{max}
                  </b>
                </div>
                <div className="track">
                  <div style={{ width: (100 * v) / max + "%" }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-4 flex gap-4 flex-wrap items-start">
        {video && (
          <button className="link" onClick={() => show(!watch)}>
            <Play />
            {watch ? "Close preview" : "Preview cut"}
          </button>
        )}
        <details className="flex-1 min-w-40">
          <summary>Source transcript</summary>
          <p className="mt-2">{lines}</p>
        </details>
      </div>
      {!video && <YouTubePreview source={source} clip={c} />}
      {video && watch && (
        <video
          key={c.startTime}
          className="mx-auto mt-3 w-52 aspect-[9/16] object-cover rounded-xl"
          controls
          playsInline
          src={video}
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = c.startTime;
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.currentTime >= c.endTime) {
              v.pause();
              v.currentTime = c.startTime;
            } else if (v.currentTime < c.startTime - 0.05)
              v.currentTime = c.startTime;
          }}
        />
      )}
    </article>
  );
}
export function Rendered({ blob }: { blob: Blob }) {
  const [src, show] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    <div className="mt-3">
      <div className="row text-emerald-800">
        <CheckCircle2 size={17} />
        9:16 and duration verified
      </div>
      <video
        controls
        playsInline
        src={src || undefined}
        className="mt-3 rounded-xl w-44"
      />
    </div>
  );
}
