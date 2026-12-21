import { useRef, useState } from "react";
import { assGenerator, type Word, type ViralReelConfig } from "./assGenerator";
import { canvasThumbnail } from "./canvasThumbnail";
export type Output = { name: string; files: Record<string, Blob> };
export function useViralReelRenderer() {
  const lock = useRef(false);
  const [progress, set] = useState("");
  const [outputs, results] = useState<Output[]>([]);
  async function render(
    file: File,
    words: Word[],
    clips: ViralReelConfig[],
    covers: Map<ViralReelConfig, Blob>,
  ) {
    if (lock.current || !clips.length) return;
    lock.current = true;
    results([]);
    set("Loading renderer…");
    try {
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const width = matchMedia("(max-width: 767px), (pointer: coarse)").matches
          ? 720
          : 1080,
        height = (width * 16) / 9;
      for (const [i, c] of clips.entries()) {
        const ff = new FFmpeg();
        const prefix = "Clip " + (i + 1) + " of " + clips.length;
        set(prefix + " · Preparing");
        try {
          await mount(ff, file);
          await ff.createDir("/fonts");
          for (const font of [
            "Ramabhadra",
            "Montserrat-Bold",
            "notosansdevanagari",
            "notosansmalayalam",
            "notosanstamil",
          ]) {
            const r = await fetch("/fonts/" + font + ".ttf");
            if (!r.ok) throw Error("Font unavailable");
            await ff.writeFile(
              "/fonts/" + font + ".ttf",
              new Uint8Array(await r.arrayBuffer()),
            );
          }
          await ff.writeFile("clip.ass", assGenerator(words, c));
          const length = c.endTime - c.startTime;
          ff.on("progress", ({ time }) =>
            set(
              prefix +
                " · " +
                Math.max(0, Math.min(99, Math.round(time / 10000 / length))) +
                "%",
            ),
          );
          const filters = [
            "crop=trunc(min(iw\\,ih*9/16)/2)*2:trunc(min(ih\\,iw*16/9)/2)*2",
            "scale=" + width + ":" + height,
            "setsar=1",
            "fps=30",
          ];
          if (c.punchZoom)
            filters.push(
              "zoompan=z='1+0.055*max(0,sin(on*PI/90))':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=" +
                width +
                "x" +
                height +
                ":fps=30",
            );
          if (c.gospelColorGrade) filters.push("colorbalance=rm=.06:bm=-.04");
          filters.push("ass=clip.ass:fontsdir=/fonts");
          const code = await ff.exec([
            "-ss",
            String(c.startTime),
            "-i",
            "/media/input.mp4",
            "-t",
            String(length),
            "-vf",
            filters.join(","),
            ...(c.normalizeAudio
              ? ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11"]
              : []),
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "out.mp4",
          ]);
          if (code !== 0)
            throw Error(
              prefix +
                " failed. Check source codec, duration and available memory.",
            );
          const video = await ff.readFile("out.mp4");
          if (typeof video === "string" || !video.byteLength)
            throw Error("Empty output");
          const files = {
            mp4: new Blob([video.buffer as ArrayBuffer], { type: "video/mp4" }),
            png: covers.get(c) || (await canvasThumbnail(c)),
            txt: new Blob([JSON.stringify(c.seoMetadata, null, 2)], {
              type: "text/plain;charset=utf-8",
            }),
          };
          results((prev) => [...prev, { name: "holyword-" + (i + 1), files }]);
        } finally {
          ff.terminate();
        }
      }
    } finally {
      lock.current = false;
      set("");
    }
  }
  return { render, progress, outputs, clear: () => results([]) };
}

async function mount(ff: import("@ffmpeg/ffmpeg").FFmpeg, file: File) {
  const { FFFSType } = await import("@ffmpeg/ffmpeg");
  const base = location.origin + "/core/";
  await ff.load({
    classWorkerURL: base + "worker.js",
    coreURL: base + "ffmpeg-core.js",
    wasmURL: base + "ffmpeg-core.wasm",
  });
  await ff.createDir("/media");
  if (
    !(await ff.mount(
      FFFSType.WORKERFS,
      { files: [new File([file], "input.mp4")] },
      "/media",
    ))
  )
    throw Error("Cannot read local file");
}
export async function transcribe(
  file: File,
  language: import("./assGenerator").Profile["language"],
) {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  const ff = new FFmpeg();
  let audio: Float32Array;
  try {
    await mount(ff, file);
    const code = await ff.exec([
      "-i",
      "/media/input.mp4",
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-f",
      "f32le",
      "audio.raw",
    ]);
    if (code) throw Error("No readable audio. Paste a transcript instead.");
    const data = await ff.readFile("audio.raw");
    if (typeof data === "string") throw Error("Invalid audio");
    audio = new Float32Array(data.buffer);
  } finally {
    ff.terminate();
  }
  const worker = new Worker(new URL("./speech.worker.ts", import.meta.url));
  const failure = Error(
    "Local transcription unavailable. Check model access or paste a transcript.",
  );
  try {
    return await new Promise<string>((resolve, reject) => {
      worker.onerror = () => reject(failure);
      worker.onmessage = (e) => (e.data ? resolve(e.data) : reject(failure));
      worker.postMessage({ audio, language }, [audio.buffer]);
    });
  } finally {
    worker.terminate();
  }
}
