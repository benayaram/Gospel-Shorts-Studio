import { YoutubeTranscript } from "youtube-transcript";
import { z } from "zod";
import {
  input,
  type Word,
  type Profile,
  type ViralReelConfig,
} from "./schema.js";
import {
  lines,
  peaks,
  prompt,
  rank,
  responseSchema,
  limits,
  type Proposal,
} from "./clipping.js";
import { gemini, Invalid, SourceRequired } from "./provider.js";
import { youtubeSource, videoHighlights } from "./youtube.js";
type Input = z.infer<typeof input>;
function seconds(t: string) {
  return t
    .replace(",", ".")
    .split(":")
    .reduce((n, v) => n * 60 + Number(v), 0);
}
async function timeline(
  { url, transcript, duration, words: timed }: Input,
  videoId?: string,
) {
  const words: Word[] = [];
  function add(line: string, start: number, length: number) {
    const parts = line
      .replace(/<[^>]*>/g, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    parts.forEach((text, i) =>
      words.push({
        text,
        start: start + (i * length) / parts.length,
        end: start + ((i + 1) * length) / parts.length,
      }),
    );
  }

  let timing = "Cue timing · estimated words";
  if (timed) {
    if (transcript || url) throw new Invalid("Use a single transcript source.");
    words.push(...timed);
    timing = "Timed transcript · review boundaries";
  } else if (transcript) {
    const cues = [
      ...transcript
        .replaceAll("\r", "")
        .matchAll(
          /^([\d:.,]+)\s+-->\s+([\d:.,]+)[^\n]*\n([\s\S]*?)(?=\n\s*\n|(?![\s\S]))/gm,
        ),
    ];
    if (!cues.length && transcript.includes("-->"))
      throw new Invalid("Check the timestamps in your captions.");
    if (cues.length)
      for (const [, a, b, line] of cues)
        add(line, seconds(a), seconds(b) - seconds(a));
    else {
      timing = "Estimated timing · review cuts before export";
      add(transcript, 0, duration || transcript.split(/\s+/).length / 2.4);
    }
  } else if (videoId) {
    const signal = AbortSignal.timeout(8000);
    try {
      const rows = await YoutubeTranscript.fetchTranscript(videoId, {
        fetch: (u, o) => fetch(u, { ...o, signal }),
      });
      const scale = rows.some((r) => r.duration > 100) ? 1000 : 1;
      for (const [i, row] of rows.entries()) {
        const next = rows[i + 1]?.offset ?? Infinity;
        const end = Math.min(next, row.offset + row.duration);
        if (end > row.offset)
          add(row.text, row.offset / scale, (end - row.offset) / scale);
      }
    } catch {
      throw new Invalid("Cannot load captions.");
    }
  }
  if (!words.length)
    throw new Invalid("Choose a video or enter a YouTube link to start.");
  if (
    words.length > 40000 ||
    words.some(
      (w, i) =>
        w.text.length > 180 ||
        !(w.start >= 0 && w.end > w.start && w.end <= 28800) ||
        w.start < (words[i - 1]?.start || 0) ||
        (duration !== undefined && w.end > duration + 0.1),
    )
  )
    throw new Invalid("Check transcript length and cue timestamps.");
  // Rolling captions can straddle the next cue. Only paint one caption at a time.
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].start === words[i + 1].start)
      throw new Invalid(
        "Two words start at the same time. Check the captions.",
      );
    words[i].end = Math.min(words[i].end, words[i + 1].start);
  }
  return { words, timing };
}
function metadata(p: Profile, topic: string, ref: string) {
  return {
    titles: [
      topic,
      topic + " | " + p.name.slice(0, 50),
      "A moment of faith • " + topic,
    ],
    description: [
      ref,
      topic,
      p.name +
        " shares this reflection for " +
        p.audience +
        ". Follow " +
        p.handle +
        " for more in " +
        p.language +
        ".",
    ].join("\n"),
    hashtags:
      "#Gospel #Faith #" +
      p.language +
      " #" +
      p.handle.slice(1, 60).replace(/[^\p{L}\p{M}\d]/gu, ""),
    pinnedComment:
      "What spoke to you today? Share your reflection with " +
      p.handle.slice(0, 100) +
      ".",
  };
}
export async function analyze(data: Input) {
  const ai =
    data.method === "ai" ||
    (data.method === "auto" && !!process.env.GEMINI_API_KEY);
  const source = data.url ? youtubeSource(data.url) : undefined;
  const urlOnly = source && !data.transcript && !data.words;
  async function resolveSource(): Promise<{
    words: Word[];
    timing: string;
    direct?: Proposal[];
  }> {
    if (!urlOnly) return timeline(data);
    try {
      const result = await timeline(data, source.id);
      const span = result.words.at(-1)!.end - result.words[0].start;
      if (ai ? span >= limits[data.length][0] : lines(result.words).length >= 3)
        return result;
    } catch (error) {
      if (!(error instanceof Invalid)) throw error;
    }
    if (!ai || !process.env.GEMINI_API_KEY) {
      throw new SourceRequired(
        !ai && process.env.GEMINI_API_KEY
          ? "This link has no usable captions. Choose AI clipping to analyze the recording, or use the video file."
          : "This link needs video analysis. Use the video file with Basic mode, or enable GEMINI_API_KEY on the server.",
      );
    }
    return videoHighlights(data, source.uri);
  }
  const { words, timing, direct } = await resolveSource();
  const units = lines(words),
    highlights = peaks(data.levels);
  const sourceUrl = source?.uri;
  if (!ai && units.length < 3)
    throw new Invalid(
      "Include at least three complete thoughts with sentence punctuation or pauses.",
    );
  const p = data.profile;
  function clip(
    first: number,
    last: number,
    suggestion?: Proposal,
  ): ViralReelConfig {
    const from = suggestion?.from ?? units[first].a,
      to = suggestion?.to ?? units[last].b;
    const startTime = words[from].start,
      endTime = words[to].end;
    const passage = words
      .slice(from, to + 1)
      .map((u) => u.text)
      .join(" ");
    const citation = passage
      .match(/(?:[123] )?[\p{L}\p{M}]+ \d{1,3}:\d{1,3}(?:-\d+)?/u)?.[0]
      ?.slice(0, 130);
    const scriptureRef = citation
      ? citation + " • unverified, check source"
      : "No explicit reference detected";
    const topic = suggestion?.topic || units[first].text.slice(0, 72);
    const meta = suggestion?.seoMetadata || metadata(p, topic, scriptureRef);
    return {
      startTime,
      endTime,
      scores: suggestion?.scores,
      peak: highlights.find((h) => h.second >= startTime && h.second < endTime)
        ?.second,
      topic,
      scriptureRef,
      dramatizedLabel: "Narration • creative hook, not a Scripture quotation",
      hookText: suggestion?.hookText || topic.slice(0, 55),
      whyItWorks:
        suggestion?.whyItWorks ||
        "Basic cut based on timing and punctuation. Review the start and end.",
      seoMetadata: meta,
      style: p.language === "Telugu" ? "telugu_display" : "bold_gold",
      punchZoom: true,
      gospelColorGrade: true,
      normalizeAudio: true,
      watermarkLogo: true,
      aspect: "9:16",
      selected: false,
    };
  }
  if (direct) {
    return {
      words,
      timing,
      sourceUrl,
      mode: "Gemini · YouTube video",
      clips: direct.map((c) => clip(c.first, c.last, c)),
    };
  }
  if (ai) {
    if (!process.env.GEMINI_API_KEY)
      throw new Invalid(
        "AI clipping needs GEMINI_API_KEY on Render. Choose Basic for sentence cuts.",
      );
    const [min, max] = limits[data.length];
    if (words.at(-1)!.end - words[0].start < min && data.method === "ai")
      throw new Invalid(
        "The source is shorter than " +
          min +
          " seconds. Choose a shorter length or use Basic.",
      );
    try {
      const parts = await gemini(
        process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash",
        prompt(data, units, highlights),
        {
          responseMimeType: "application/json",
          responseJsonSchema: responseSchema,
          temperature: 0.3,
        },
      );
      const selected = rank(
        JSON.parse(parts.map((x) => x.text).join("")),
        units,
        data,
        words,
      );
      if (!selected.length && data.method === "auto")
        throw Error("No qualifying AI clips");
      if (!selected.length)
        throw new Invalid(
          "No distinct, complete moments passed review at " +
            min +
            "–" +
            max +
            " seconds. Try another length or focus.",
        );
      return {
        words,
        timing,
        sourceUrl,
        mode: "Gemini · AI clipping",
        clips: selected.map((c) => clip(c.first, c.last, c)),
      };
    } catch (error) {
      if (error instanceof Invalid) throw error;
      if (data.method === "ai")
        throw new Invalid(
          "AI analysis failed. Retry or choose Basic for sentence cuts. Check the Render model, key and quota if this continues.",
        );
      console.warn("Legacy client using basic cuts after Gemini failure");
    }
  }
  const count = Math.min(
    units.length,
    8,
    Math.max(3, Math.round(words.at(-1)!.end / 40)),
  );
  // Preserve sentence boundaries, even when a single thought exceeds the target.
  const candidates: ViralReelConfig[] = [];
  for (let first = 0; first < units.length;) {
    let last = first;
    const start = words[units[first].a].start;
    const limit = units.length - Math.max(0, count - candidates.length - 1);
    while (
      last + 1 < limit &&
      words[units[last].b].end - start < 35 &&
      words[units[last + 1].b].end - start <= 60
    )
      last++;
    candidates.push(clip(first, last));
    first = last + 1;
  }
  const clips = candidates;
  const score = (c: ViralReelConfig) =>
    Number(c.scriptureRef.includes(":")) * 30 +
    Number(/[!?]/.test(c.topic)) * 10 -
    Math.abs(35 - (c.endTime - c.startTime));
  return {
    words,
    timing,
    sourceUrl,
    mode: "Basic · sentence cuts without AI",
    clips: clips.sort((a, b) => score(b) - score(a)).slice(0, data.count),
  };
}
