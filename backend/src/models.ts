import { Schema, model } from "mongoose";
const ministry = {
  name: String,
  handle: String,
  language: String,
  audience: String,
};
export const MinistryProfile = model(
  "MinistryProfile",
  new Schema(
    { owner: { type: String, unique: true }, ...ministry },
    { timestamps: true },
  ),
);
const ViralReelConfig = new Schema(
  {
    topic: String,
    scores: {
      type: new Schema(
        {
          hook: Number,
          standalone: Number,
          payoff: Number,
          energy: Number,
          specifics: Number,
          ending: Number,
        },
        { _id: false },
      ),
      default: undefined,
    },
    peak: Number,
    startTime: Number,
    endTime: Number,
    scriptureRef: String,
    dramatizedLabel: String,
    hookText: String,
    whyItWorks: String,
    seoMetadata: {
      titles: [String],
      description: String,
      hashtags: String,
      pinnedComment: String,
    },
    style: String,
    punchZoom: Boolean,
    gospelColorGrade: Boolean,
    normalizeAudio: Boolean,
    watermarkLogo: Boolean,
    selected: Boolean,
    aspect: String,
  },
  { _id: false },
);
const schema = new Schema(
  {
    owner: String,
    id: String,
    profile: ministry,
    source: String,
    words: [
      new Schema({ text: String, start: Number, end: Number }, { _id: false }),
    ],
    clips: [ViralReelConfig],
  },
  { timestamps: true },
);
schema.index({ owner: 1, id: 1 }, { unique: true });
export const Project = model("Project", schema);
