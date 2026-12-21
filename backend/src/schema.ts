import { z } from "zod";
export const short = z.string().trim().min(1).max(180);
export const profile = z.strictObject({
  name: short,
  language: z.enum(["English", "Telugu", "Hindi", "Tamil", "Malayalam"]),
  handle: short.regex(/^@[\p{L}\p{M}\d_.-]+$/u),
  audience: short,
});
const time = z.number().min(0).max(28800);
const word = z
  .strictObject({ text: short, start: time, end: time })
  .refine((w) => w.end > w.start);
export const points = z.strictObject({
  hook: z.int().min(0).max(25),
  standalone: z.int().min(0).max(20),
  payoff: z.int().min(0).max(20),
  energy: z.int().min(0).max(15),
  specifics: z.int().min(0).max(10),
  ending: z.int().min(0).max(10),
});
export const input = z.strictObject({
  profile,
  method: z.enum(["ai", "basic", "auto"]).default("auto"),
  focus: z.string().trim().max(240).default(""),
  length: z.enum(["short", "standard", "extended"]).default("standard"),
  count: z.int().min(1).max(8).default(5),
  levels: z.array(z.number().min(-120).max(12)).max(28801).default([]),
  words: z.array(word).min(1).max(40000).optional(),
  transcript: z.string().trim().max(160000).default(""),
  url: z.string().max(500).default(""),
  duration: z.number().positive().max(28800).optional(),
});
export const seo = z.strictObject({
  titles: z.array(short).length(3),
  description: z.string().min(1).max(2500),
  hashtags: short,
  pinnedComment: short,
});
export const idea = z.strictObject({
  first: z.int().nonnegative(),
  last: z.int().nonnegative(),
  topic: short,
  hookText: short.max(80),
  whyItWorks: short,
  seoMetadata: seo,
});
export const reel = idea
  .omit({ first: true, last: true })
  .extend({
    scores: points.optional(),
    peak: time.optional(),
    startTime: time,
    endTime: time,
    scriptureRef: short,
    dramatizedLabel: short,
    style: z.enum(["bold_gold", "clean_box", "telugu_display"]),
    punchZoom: z.boolean(),
    gospelColorGrade: z.boolean(),
    normalizeAudio: z.boolean(),
    watermarkLogo: z.boolean(),
    selected: z.boolean(),
    aspect: z.enum(["9:16", "16:9"]),
  })
  .refine((c) => c.endTime > c.startTime);
export const project = z.strictObject({
  id: z.uuid(),
  profile,
  words: z.array(word).min(1).max(40000),
  clips: z.array(reel).min(1).max(8),
  source: short,
});
export type ProjectData = z.infer<typeof project>;
export type ViralReelConfig = z.infer<typeof reel>;
export type Word = ProjectData["words"][number];
export type Profile = z.infer<typeof profile>;
