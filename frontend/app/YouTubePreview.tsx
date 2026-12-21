import { Play } from "lucide-react";
import { useState } from "react";
import type { ViralReelConfig } from "../lib/assGenerator";

export function youtubeId(source: string) {
  return /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/.exec(
    source,
  )?.[1];
}

// Rebuild the player URL from a validated ID, never a stored URL or arbitrary HTML.
export function YouTubePreview({
  source,
  clip,
}: {
  source: string;
  clip: ViralReelConfig;
}) {
  const id = youtubeId(source);
  const [open, setOpen] = useState(false);
  if (!id) return null;
  const start = Math.floor(clip.startTime),
    end = Math.ceil(clip.endTime);
  const player =
    "https://www.youtube.com/embed/" +
    id +
    "?start=" +
    start +
    "&end=" +
    end +
    "&playsinline=1&autoplay=1";
  return (
    <div className="mt-4">
      <div className="row flex-wrap gap-3">
        {typeof HTMLIFrameElement !== "undefined" &&
          "credentialless" in HTMLIFrameElement.prototype && (
            <button
              type="button"
              className="btn"
              onClick={() => setOpen(!open)}
            >
              <Play />
              {open ? "Close preview" : "Preview on YouTube"}
            </button>
          )}
        <a
          className="link"
          href={"https://www.youtube.com/watch?v=" + id + "&t=" + start + "s"}
          target="_blank"
          rel="noopener"
        >
          Open at {start}s ↗
        </a>
      </div>
      {open && (
        <iframe
          key={player}
          title={"YouTube preview of " + clip.topic}
          className="mt-3 aspect-video w-full rounded-xl"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          ref={(node) => {
            if (node && !node.hasAttribute("src")) {
              // Nested YouTube browsing contexts do not send COEP headers.
              node.setAttribute("credentialless", "");
              node.src = player;
            }
          }}
        />
      )}
    </div>
  );
}
