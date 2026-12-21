import type { ViralReelConfig, Word } from "../../backend/src/schema";
export type {
  ViralReelConfig,
  Word,
  Profile,
  ProjectData,
} from "../../backend/src/schema";
export function stamp(t: number) {
  const n = Math.round(Math.max(0, t) * 100);
  const two = (v: number) => String(Math.floor(v)).padStart(2, "0");
  return (
    Math.floor(n / 360000) +
    ":" +
    two((n / 6000) % 60) +
    ":" +
    two((n / 100) % 60) +
    "." +
    two(n % 100)
  );
}
function safe(text: string) {
  return text
    .replaceAll("\\", "＼")
    .replaceAll("{", "｛")
    .replaceAll("}", "｝")
    .replace(/[\r\n]/g, " ");
}
type Settings = Pick<
  ViralReelConfig,
  "startTime" | "endTime" | "hookText" | "style" | "watermarkLogo"
>;
export function assGenerator(words: Word[], c: Settings) {
  const { startTime: start, endTime: end } = c;
  const box = c.style === "clean_box";
  const font = c.style === "telugu_display" ? "Ramabhadra" : "Montserrat";
  const style = (
    name: string,
    size: number,
    color: string,
    border: number,
    align: number,
    margin: number,
  ) =>
    `Style: ${name},${font},${size},&H00${color},&H00FFFFFF,&H40170808,&H80000000,-1,0,0,0,100,100,0,0,${border},5,0,${align},50,50,${margin},1`;
  const lines = [
    `[Script Info]
ScriptType: v4.00+
PlayResX: 720
PlayResY: 1280
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${style("Caption", 60, box ? "FFFFFF" : "30C4F4", box ? 3 : 1, 2, 270)}
${style("Hook", 44, "FFFFFF", 3, 8, 132)}
${style("Mark", 25, "FFFFFF", 1, 9, 50)}
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`,
  ];
  function event(a: number, b: number, name: string, text: string) {
    if (stamp(a) !== stamp(b))
      lines.push(`Dialogue: 0,${stamp(a)},${stamp(b)},${name},,0,0,0,,${text}`);
  }
  event(
    0,
    Math.min(3, end - start),
    "Hook",
    String.raw`{\fad(150,300)}` + safe(c.hookText),
  );
  if (c.watermarkLogo) event(0, end - start, "Mark", "@holyword");
  for (const w of words)
    if (w.start < end && w.end > start)
      event(
        Math.max(0, w.start - start),
        Math.min(end, w.end) - start,
        "Caption",
        String.raw`{\fscx85\fscy85\t(0,90,\fscx100\fscy100)}` + safe(w.text),
      );
  return lines.join("\n") + "\n";
}
