import type { Word, ViralReelConfig } from "./assGenerator";
export function edge(
  words: Word[],
  target: number,
  key: "startTime" | "endTime",
) {
  const times = words.map((w) => (key === "startTime" ? w.start : w.end));
  return times.reduce((best, v) =>
    Math.abs(v - target) < Math.abs(best - target) ? v : best,
  );
}
export function overlapping(clips: ViralReelConfig[]) {
  return clips.some((c, i) =>
    clips
      .slice(i + 1)
      .some((s) => s.startTime < c.endTime && c.startTime < s.endTime),
  );
}
export function punchTimes(words: Word[], clip: ViralReelConfig) {
  const times: number[] = [];
  let previous = clip.startTime;
  for (let i = 1; i < words.length; i++) {
    const w = words[i],
      prior = words[i - 1];
    if (w.start >= clip.endTime - 3) break;
    if (
      w.start - previous >= 12 &&
      (/[.!?।]["”’']?$/.test(prior.text) || w.start - prior.end > 0.8)
    ) {
      times.push(+(w.start - clip.startTime).toFixed(3));
      previous = w.start;
    }
  }
  return times;
}
export function zoomFilter(times: number[], width: number, height: number) {
  // Alternate framing on the first frame of a new sentence.
  const zoom = times.length
    ? "1+0.055*mod(" +
      times.map((t) => "gte(on," + Math.ceil(t * 30) + ")").join("+") +
      ",2)"
    : "1.045";
  return (
    "zoompan=z='" +
    zoom +
    "':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=" +
    width +
    "x" +
    height +
    ":fps=30"
  );
}
