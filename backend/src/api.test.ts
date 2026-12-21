import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "./app.js";
delete process.env.GEMINI_API_KEY;
delete process.env.MONGODB_URI;
const profile = {
  name: "Holy Word",
  handle: "@holyword_2023",
  language: "English",
  audience: "Everyone",
};
const path = "/api/analyze-transcript";
test("reject missing captions, arbitrary hosts, malformed profile and binary fields", async () => {
  for (const body of [
    { profile },
    { profile, url: "https://invalid.test/watch?v=abcdefghijk" },
    { profile: { ...profile, language: "invalid" } },
    { profile, video: "base64" },
  ])
    await request(app).post(path).send(body).expect(400);
  await request(app)
    .post("/api/generate-thumbnail")
    .send({ aspect: "10:1" })
    .expect(400);
  await request(app).get("/api/projects").expect(401);
});
test("rank and save metadata only", async () => {
  const { body } = await request(app)
    .post(path)
    .send({
      profile,
      transcript: "Grace saves. Read John 3:16. Love others.",
      duration: 30,
    })
    .expect(200);
  assert.equal(body.clips.length, 3);
  assert.match(body.clips[0].scriptureRef, /John 3:16.*unverified/);
  assert.equal(body.words.at(-1).end, 30);
  const data = {
    profile,
    source: "test",
    id: crypto.randomUUID(),
    clips: body.clips,
    words: body.words,
  };
  const post = (obj: object) =>
    request(app)
      .post("/api/projects")
      .set("Authorization", "Bearer " + crypto.randomUUID())
      .send(obj);
  await post(data).expect(200);
  await post({ ...data, video: "bytes" }).expect(400);
});
test("preserves multi-line timed cues and rejects too few thoughts", async () => {
  const transcript =
    "1\n00:00:01,200 --> 00:00:03,000\nLove one\nanother.\n\n2\n00:00:04,000 --> 00:00:08,000\nBelieve. Rejoice!";
  const { body } = await request(app)
    .post(path)
    .send({ profile, transcript })
    .expect(200);
  assert.equal(body.words[0].start, 1.2);
  assert.equal(body.words[2].text, "another.");
  assert.equal(body.words.at(-1).end, 8);
  await request(app)
    .post(path)
    .send({ profile, transcript: "One thought." })
    .expect(400);
});
test("thumbnail fallback includes prompt and no remote image", async () => {
  const { body } = await request(app)
    .post("/api/generate-thumbnail")
    .send({ topic: "Faith", hookText: "Rejoice", aspect: "16:9" })
    .expect(200);
  assert.match(body.prompt, /Rejoice/);
  assert.equal(body.imageUrl, null);
});
