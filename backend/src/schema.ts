import { z } from "zod";
export const short = z.string().trim().min(1).max(180);
export const profile = z.strictObject({
  name: short,
  language: z.enum(["English", "Telugu", "Hindi", "Tamil", "Malayalam"]),
  handle: short.regex(/^@[\p{L}\p{M}\d_.-]+$/u),
  audience: short,
});
export const input = z.strictObject({
  profile,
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
const time = z.number().min(0).max(28800);
export const reel = idea
  .omit({ first: true, last: true })
  .extend({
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
  words: z
    .array(z.strictObject({ text: short, start: time, end: time }))
    .min(1)
    .max(40000),
  clips: z.array(reel).min(1).max(8),
  source: short,
});
export type ProjectData = z.infer<typeof project>;
export type ViralReelConfig = z.infer<typeof reel>;
export type Word = ProjectData["words"][number];
export type Profile = z.infer<typeof profile>;
