import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import request from "supertest";
import { app } from "./app.js";
import { peaks } from "./clipping.js";
const profile = {
  name: "Holy Word",
  language: "English",
  handle: "@holyword",
  audience: "Students",
};
const body = {
  profile,
  method: "ai",
  focus: "Faith",
  length: "standard",
  count: 3,
  transcript:
    "Welcome back to our channel.\nWhy pray when you feel alone? Grace meets you in silence.\nForgiveness takes courage. Try one small step.\nFaith takes practice. Choose to trust today.",
  duration: 93,
};
const scores = {
  hook: 22,
  standalone: 18,
  payoff: 19,
  energy: 11,
  specifics: 7,
  ending: 9,
};
const idea = {
  first: 1,
  last: 2,
  scores,
  topic: "Prayer",
  hookText: "Grace in the quiet",
  whyItWorks: "A question resolves with encouragement.",
  seoMetadata: {
    titles: ["Quiet faith", "When you pray", "Grace today"],
    description: "An invitation to pray.",
    hashtags: "#Faith",
    pinnedComment: "What helped you pray?",
  },
};
const route = "/api/analyze-transcript";
const original = globalThis.fetch;
delete process.env.GEMINI_API_KEY;
delete process.env.GROQ_API_KEY;
delete process.env.MONGODB_URI;
afterEach(() => {
  globalThis.fetch = original;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
});
function model(value: unknown) {
  process.env.GEMINI_API_KEY = "test-only";
  let payload = "";
  globalThis.fetch = async (_, init) => {
    payload = String(init?.body);
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }],
    });
  };
  return () => JSON.parse(payload);
}
test("AI mode never substitutes unscored suggestions", async () => {
  const r = await request(app).post(route).send(body).expect(400);
  assert.match(r.body.error, /GEMINI_API_KEY/);
  model([]);
  await request(app).post(route).send(body).expect(400);
  globalThis.fetch = async () => new Response(null, { status: 429 });
  await request(app).post(route).send(body).expect(400);
  await request(app)
    .post(route)
    .send({ ...body, method: "basic" })
    .expect(200);
});
test("Gemini selections use source time, distinguish review candidates and reject weak, invalid, repeated or overlapping cuts", async () => {
  const levels = Array(93).fill(-32);
  levels[21] = -18;
  const payload = model([
    {
      ...idea,
      first: 3,
      last: 4,
      topic: "Courage",
      hookText: "A first step toward forgiveness",
      scores: { ...scores, hook: 12, payoff: 9 },
    },
    { ...idea, first: 0, last: 1, scores: { ...scores, hook: 25 } },
    { ...idea, first: 1, last: 1 }, // short
    {
      ...idea,
      first: 2,
      last: 3,
      hookText: "Hope when you wait",
      scores: { ...scores, hook: 19 },
    },
    {
      ...idea,
      first: 5,
      last: 6,
      hookText: "Faith in ordinary life",
      scores: { ...scores, hook: 1, energy: 0, payoff: 3 },
    },
    { ...idea, first: 5, last: 6 }, // duplicate hook
    { ...idea, last: 100 },
    { ...idea, scores: { ...scores, hook: 28 } },
    idea,
  ]);
  const r = await request(app)
    .post(route)
    .send({ ...body, levels })
    .expect(200);
  assert.match(payload().contents[0].parts[0].text, /"second":21/);
  assert.equal(r.body.clips.length, 2);
  const [one, two] = r.body.clips;
  assert.equal(one.startTime, r.body.words[5].start);
  assert.equal(one.peak, 21);
  assert.equal(one.endTime, two.startTime);
  assert.equal(two.topic, "Courage");
  await request(app)
    .post("/api/projects")
    .set("Authorization", "Bearer " + crypto.randomUUID())
    .send({
      profile,
      id: crypto.randomUUID(),
      source: "test",
      words: r.body.words,
      clips: r.body.clips,
    })
    .expect(200);
});
test("peaks use the median, six dB minimum and 20 second separation", () => {
  const a = Array(65).fill(-30);
  a[5] = -21;
  a[12] = -11;
  a[38] = -24;
  a[62] = -25;
  assert.deepEqual(peaks(a), [
    { second: 12, rise: 19 },
    { second: 38, rise: 6 },
  ]);
});
test("cloud audio has bounded duration and no server-side video handling", async () => {
  const endpoint = "/api/transcribe?language=English";
  const post = (size: number) =>
    request(app)
      .post(endpoint)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.alloc(size));
  const payload = model([{ start: 0, end: 1.5, text: "Have faith." }]);
  await post(3).expect(400);
  const r = await post(32000).expect(200);
  const audio = payload().contents[0].parts[1].inlineData;
  assert.equal(Buffer.from(audio.data, "base64").readUInt32LE(40), 32000);
  assert.equal(r.body.words[1].start, 0.5);
  assert.equal(r.body.words[1].end, 1);
  await request(app)
    .post(route)
    .send({ ...body, words: r.body.words })
    .expect(400);
});
test("Whisper keeps individual word boundaries and punctuation", async () => {
  process.env.GROQ_API_KEY = "test-only";
  globalThis.fetch = async () =>
    Response.json({
      text: "Keep praying.",
      words: [
        { word: "Keep", start: 0.05, end: 0.24 },
        { word: "praying", start: 0.3, end: 0.91 },
      ],
    });
  const r = await request(app)
    .post("/api/transcribe?language=English")
    .set("Content-Type", "application/octet-stream")
    .send(Buffer.alloc(32000))
    .expect(200);
  assert.deepEqual(r.body.words[1], {
    text: "praying.",
    start: 0.3,
    end: 0.91,
  });
});
test("verbatim anchors trim an unpunctuated line and reject invented words", async () => {
  const transcript =
    "welcome friends we are here why do we feel alone grace meets us in silence thanks for watching";
  const cuts = [
    {
      ...idea,
      first: 0,
      last: 0,
      opening: "why do we",
      closing: "us in silence",
    },
  ];
  model(cuts);
  const response = await request(app)
    .post(route)
    .send({ ...body, transcript, duration: 54 })
    .expect(200);
  assert.equal(response.body.clips[0].startTime, 15);
  assert.equal(response.body.clips[0].endTime, 45);
  model([{ ...cuts[0], opening: "why do people" }]);
  await request(app)
    .post(route)
    .send({ ...body, transcript, duration: 54 })
    .expect(400);
});
