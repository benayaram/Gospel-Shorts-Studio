import { edge, punchTimes } from "../lib/cut";
import { useEffect, useRef, useState } from "react";
import { Copy, ImagePlus, SlidersHorizontal, Play, Pause } from "lucide-react";
import type { ViralReelConfig, Word } from "../lib/assGenerator";
import { canvasThumbnail } from "../lib/canvasThumbnail";
import { api, download } from "../lib/client";
function CopyField({ title, value }: { title: string; value: string }) {
  const [label, set] = useState("Copy");
  return (
    <div className="mt-4 border-t pt-3">
      <div className="row justify-between">
        <strong>{title}</strong>
        <button
          className="link"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              set("Copied");
            } catch {
              set("Select text to copy");
            }
            setTimeout(() => set("Copy"), 2000);
          }}
        >
          <Copy />
          {label}
        </button>
      </div>
      <p className="whitespace-pre-wrap">{value}</p>
    </div>
  );
}
export function Editor({
  c,
  change,
  url,
  duration,
  words,
  covers,
}: {
  c: ViralReelConfig;
  change: (v: ViralReelConfig) => void;
  url: string;
  duration: number;
  words: Word[];
  covers: Map<ViralReelConfig, Blob>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, seek] = useState(c.startTime);
  const [playing, play] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [img, show] = useState("");
  const cover = covers.get(c);
  useEffect(() => {
    if (!cover) {
      show("");
      return;
    }
    const u = URL.createObjectURL(cover);
    show(u);
    return () => URL.revokeObjectURL(u);
  }, [cover]);
  useEffect(() => {
    if (video.current) video.current.currentTime = c.startTime;
    seek(c.startTime);
  }, [c.startTime, url]);
  function patch(values: Partial<ViralReelConfig>) {
    const next = { ...c, ...values };
    if (cover && next.hookText === c.hookText && next.aspect === c.aspect)
      covers.set(next, cover);
    else setPrompt("");
    change(next);
  }
  async function generate() {
    setBusy(true);
    try {
      const { topic, aspect, hookText } = c;
      const data = await api<{ prompt: string; imageUrl: string | null }>(
        "generate-thumbnail",
        { topic, aspect, hookText },
      ).catch(() => ({ prompt: topic + " — " + hookText, imageUrl: null }));
      const blob = await canvasThumbnail(c, data.imageUrl || undefined).catch(
        () => canvasThumbnail(c),
      );
      covers.set(c, blob);
      setPrompt(
        (data.imageUrl ? "Nano Banana" : "Canvas fallback") +
          " · " +
          data.prompt,
      );
    } catch {
      setPrompt("Could not create thumbnail. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  const elapsed = time - c.startTime;
  const seo = c.seoMetadata;
  const punches = punchTimes(words, c);
  return (
    <div className="grid2">
      <section className="card">
        <div className="preview">
          {url ? (
            <video
              playsInline
              ref={video}
              src={url}
              onPlay={() => play(true)}
              onPause={() => play(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.currentTime >= c.endTime) {
                  v.pause();
                  v.currentTime = c.startTime;
                }
                seek(v.currentTime);
              }}
              style={{
                filter: c.gospelColorGrade
                  ? "sepia(.18) saturate(1.12)"
                  : "none",
                transform:
                  "scale(" +
                  (c.punchZoom
                    ? punches.length
                      ? 1 +
                        0.055 * (punches.filter((t) => elapsed >= t).length % 2)
                      : 1.045
                    : 1) +
                  ")",
              }}
            />
          ) : (
            <p className="pt-64">Attach the source video to play</p>
          )}
          {c.watermarkLogo && (
            <span className="top-4 text-right text-xs">@holyword</span>
          )}
          {elapsed < 3 && <span className="banner">{c.hookText}</span>}
          <span className={"caption " + c.style}>
            {words.find((w) => w.start <= time && w.end > time)?.text}
          </span>
        </div>
        <div className="row mt-3">
          <button
            aria-label="Play or pause"
            disabled={!url}
            onClick={() => {
              const v = video.current;
              if (v?.paused) void v.play().catch(() => play(false));
              else v?.pause();
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <input
            aria-label="Seek"
            type="range"
            min={c.startTime}
            max={c.endTime}
            step=".01"
            value={time}
            onChange={(e) => {
              if (video.current) video.current.currentTime = +e.target.value;
              seek(+e.target.value);
            }}
          />
        </div>
        {(["startTime", "endTime"] as const).map((k) => (
          <div key={k} className="row mt-3 justify-between">
            <b>
              {k === "startTime" ? "Start" : "End"} · {c[k].toFixed(2)}s
            </b>
            <div className="row">
              {[-5, 5].map((delta) => {
                const v = edge(
                  words,
                  Math.min(duration || 28800, Math.max(0, c[k] + delta)),
                  k,
                );
                return (
                  <button
                    key={delta}
                    className="btn"
                    disabled={
                      v === c[k] ||
                      (k === "startTime" ? v >= c.endTime : v <= c.startTime)
                    }
                    onClick={() =>
                      patch({ [k]: v, scores: undefined, peak: undefined })
                    }
                  >
                    {delta > 0 ? "+" : ""}
                    {delta}s
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <p className="muted mt-3">
          Edits snap to the nearest word. Recheck the hook and SEO after
          trimming. Preview approximates effects. Audio normalization applies on
          export.
        </p>
      </section>
      <section className="card">
        <h2>
          <SlidersHorizontal />
          Reel settings
        </h2>
        <fieldset disabled={busy}>
          <label>
            Viral hook · first 3 seconds
            <input
              maxLength={80}
              value={c.hookText}
              onChange={(e) => patch({ hookText: e.target.value })}
            />
          </label>
          <label>
            Caption style
            <select
              value={c.style}
              onChange={(e) =>
                patch({ style: e.target.value as ViralReelConfig["style"] })
              }
            >
              <option value="bold_gold">Bold gold</option>
              <option value="clean_box">Clean box</option>
              <option value="telugu_display">Telugu display</option>
            </select>
          </label>
          <div className="grid sm:grid-cols-2">
            {(
              [
                ["punchZoom", "Punch zoom"],
                ["gospelColorGrade", "Warm gospel grade"],
                ["normalizeAudio", "Normalize audio"],
                ["watermarkLogo", "@holyword watermark"],
              ] as const
            ).map(([key, label]) => (
              <label className="row" key={key}>
                <input
                  type="checkbox"
                  checked={c[key]}
                  onChange={() => patch({ [key]: !c[key] })}
                />
                {label}
              </label>
            ))}
          </div>
          <h2 className="mt-7">
            <ImagePlus />
            Nano Banana thumbnail
          </h2>
          <div className="row mt-4">
            <select
              aria-label="Thumbnail ratio"
              value={c.aspect}
              onChange={(e) =>
                patch({ aspect: e.target.value as ViralReelConfig["aspect"] })
              }
            >
              <option>9:16</option>
              <option>16:9</option>
            </select>
            <button
              className="btn primary"
              disabled={!c.hookText.trim()}
              onClick={generate}
            >
              {busy ? "Generating…" : "Generate"}
            </button>
          </div>
        </fieldset>
        <p className="muted mt-3">{prompt}</p>
        {img && cover && (
          <button
            onClick={() => download(cover, "cover.png")}
            className="flex-col mx-auto mt-3"
          >
            <img
              className="max-h-60 rounded-lg"
              src={img}
              alt="Generated thumbnail"
            />
            Download PNG
          </button>
        )}
      </section>
      <section className="card col-span-full">
        <h2>Ministry SEO</h2>
        <p className="muted">
          {c.scriptureRef} · {c.dramatizedLabel}
        </p>
        {seo.titles.map((t, i) => (
          <CopyField key={i} title={"Title " + (i + 1)} value={t} />
        ))}
        <CopyField title="Description" value={seo.description} />
        <CopyField title="Hashtags" value={seo.hashtags} />
        <CopyField title="Pinned comment" value={seo.pinnedComment} />
      </section>
    </div>
  );
}
