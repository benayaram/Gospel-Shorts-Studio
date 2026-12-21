import { punchTimes, zoomFilter } from "./cut";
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
            filters.push(zoomFilter(punchTimes(words, c), width, height));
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
          await verifyVideo(files.mp4, width, height, length);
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
async function localSpeech(worker: Worker, pcm: Int16Array, language: string) {
  const audio = Float32Array.from(pcm, (x) => x / 32768);
  const failure = Error(
    "Whisper could not transcribe on this device. Check the model download or try cloud transcription.",
  );
  return new Promise<Word[]>((resolve, reject) => {
    const timer = setTimeout(() => reject(failure), 300000);
    worker.onerror = () => {
      clearTimeout(timer);
      reject(failure);
    };
    worker.onmessage = (event) => {
      clearTimeout(timer);
      if (Array.isArray(event.data)) resolve(event.data);
      else reject(failure);
    };
    worker.postMessage({ audio, language }, [audio.buffer]);
  });
}

// Decode only on the device. With captions, send one volume reading per second.
// The audio itself leaves the browser only for the explicit cloud option.
export async function inspectAudio(
  file: File,
  duration: number,
  language: string,
  operation: "cloud" | "local" | "levels",
  progress: (label: string) => void,
) {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  const ff = new FFmpeg();
  const words: Word[] = [],
    levels: number[] = [];
  let engine = "";
  let worker: Worker | undefined;
  try {
    await mount(ff, file);
    if (operation === "levels") {
      const code = await ff.exec([
        "-i",
        "/media/input.mp4",
        "-vn",
        "-af",
        "aresample=8000,asetnsamples=n=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=rms.txt",
        "-f",
        "null",
        "-",
      ]);
      if (code === 0) {
        const log = String(await ff.readFile("rms.txt", "utf8"));
        for (const match of log.matchAll(/RMS_level=([^\s]+)/g)) {
          levels.push(
            Math.max(
              -120,
              Math.min(
                12,
                Number.isFinite(Number(match[1])) ? Number(match[1]) : -120,
              ),
            ),
          );
        }
      }
    } else {
      if (operation === "local")
        worker = new Worker(new URL("./speech.worker.ts", import.meta.url));
      for (let offset = 0; offset < duration; offset += 90) {
        progress(
          (worker
            ? "Local Whisper · first use downloads a model · part "
            : "Transcribing audio · part ") +
            (1 + offset / 90) +
            " of " +
            Math.ceil(duration / 90),
        );
        const code = await ff.exec([
          "-y",
          "-ss",
          String(offset),
          "-i",
          "/media/input.mp4",
          "-t",
          "90",
          "-vn",
          "-ac",
          "1",
          "-ar",
          "16000",
          // Container timestamps can include extra audio beyond the requested -t.
          "-af",
          "aresample=16000,atrim=end_sample=1440000",
          "-f",
          "s16le",
          "sample.raw",
        ]);
        if (code)
          throw Error("Cannot read an audio track. Choose a video with sound.");
        const raw = await ff.readFile("sample.raw");
        await ff.deleteFile("sample.raw");
        if (typeof raw === "string" || !raw.length) continue;
        const bytes = raw.subarray(0, 90 * 16000 * 2);
        const pcm = new Int16Array(
          bytes.buffer,
          bytes.byteOffset,
          bytes.byteLength / 2,
        );
        for (let i = 0; i < pcm.length; i += 16000) {
          let power = 0;
          const end = Math.min(pcm.length, i + 16000);
          for (let j = i; j < end; j++) power += (pcm[j] / 32768) ** 2;
          levels[offset + i / 16000] = Math.max(
            -120,
            10 * Math.log10(power / (end - i)),
          );
        }
        // Skip digital silence, and keep only one decoded block in memory.
        if (!pcm.some((sample) => sample !== 0)) continue;
        let segment: Word[];
        if (worker) {
          engine = "Local Whisper · estimated word timing";
          segment = await localSpeech(worker, pcm, language);
        } else {
          const res = await fetch(
            "/api/transcribe?language=" + encodeURIComponent(language),
            {
              method: "POST",
              headers: { "Content-Type": "application/octet-stream" },
              body: new Uint8Array(bytes),
              signal: AbortSignal.timeout(90000),
            },
          );
          const body = await res.json().catch(() => null);
          if (!res.ok || !body?.words)
            throw Error(
              body?.error ||
                "Cloud transcription failed. Retry or use local Whisper.",
            );
          engine = body.engine;
          segment = body.words;
        }
        for (const w of segment) {
          const start = offset + w.start,
            end = Math.min(duration, offset + w.end);
          if (end > start) words.push({ ...w, start, end });
        }
      }
      if (!words.length)
        throw Error(
          "No speech detected. Check the spoken language and audio track.",
        );
    }
    return { levels: Array.from(levels, (x) => x ?? -120), words, engine };
  } finally {
    worker?.terminate();
    ff.terminate();
  }
}

async function verifyVideo(
  blob: Blob,
  width: number,
  height: number,
  length: number,
) {
  const url = URL.createObjectURL(blob);
  try {
    const video = document.createElement("video");
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Video verification timed out.")),
        15000,
      );
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(Error("The exported video could not be read."));
      };
      video.src = url;
    });
    if (
      video.videoWidth !== width ||
      video.videoHeight !== height ||
      !Number.isFinite(video.duration) ||
      Math.abs(video.duration - length) > 0.25
    )
      throw Error(
        "Output duration or frame size did not match the clip. Check your source.",
      );
  } finally {
    URL.revokeObjectURL(url);
  }
}
