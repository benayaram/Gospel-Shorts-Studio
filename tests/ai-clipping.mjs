// Run after building both workspaces with the web server running on port 3000.
// External video, speech and AI providers are simulated. Chromium decodes and renders a real file.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { once } from "node:events";
import { app } from "../backend/dist/app.js";
process.env.GEMINI_API_KEY = "test-only";
delete process.env.GROQ_API_KEY;
delete process.env.MONGODB_URI;
const source = mkdtempSync(join(tmpdir(), "holyword-test-"));
const file = join(source, "faith.mp4");
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
const fixture = [
  { start: 0, end: 2, text: "Welcome back to our channel." },
  { start: 2, end: 7, text: "Why do we feel alone?" },
  { start: 7, end: 12, text: "Grace meets us in the silence." },
];
const idea = {
  first: 1,
  last: 2,
  topic: "Prayer",
  hookText: "Grace in the quiet",
  whyItWorks: "A question resolves with encouragement.",
  scores: {
    hook: 22,
    standalone: 18,
    payoff: 19,
    energy: 11,
    specifics: 7,
    ending: 9,
  },
  seoMetadata: {
    titles: ["Quiet faith", "When you pray", "Grace today"],
    description: "A reflection on prayer.",
    hashtags: "#Faith",
    pinnedComment: "What helped you pray?",
  },
};
const prompts = [];
const original = globalThis.fetch;
const link = "https://www.youtube.com/live/O7ezYlMri3w?si=example";
const watch = "https://www.youtube.com/watch?v=O7ezYlMri3w";
let rejectVideo = false,
  audioCalls = 0;

globalThis.fetch = async (url, opts) => {
  if (url.includes("youtube.com")) return new Response(null, { status: 403 });
  assert.ok(url.startsWith("https://generativelanguage.googleapis.com/"));
  const parts = JSON.parse(opts.body).contents[0].parts;
  if (parts[0]?.fileData) {
    assert.equal(parts[0].fileData.fileUri, watch);
    if (rejectVideo) return new Response(null, { status: 403 });
    const { first, last, ...suggestion } = idea;
    const value = [{ ...suggestion, cues: fixture.slice(1) }];
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }],
    });
  }
  if (parts[1]?.inlineData) audioCalls++;
  if (parts.length === 1) prompts.push(parts[0].text);
  return Response.json({
    candidates: [
      {
        content: {
          parts: [
            { text: JSON.stringify(parts.length > 1 ? fixture : [idea]) },
          ],
        },
      },
    ],
  });
};
try {
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=blue:size=480x270:rate=24",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440",
    "-af",
    "volume='if(between(t,5,6),5,1)':eval=frame",
    "-t",
    "12",
    "-c:v",
    "libx264",
    "-c:a",
    "aac",
    file,
  ]);
  const longFile = join(source, "sermon.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-stream_loop",
    "8",
    "-i",
    file,
    "-t",
    "104",
    "-c",
    "copy",
    longFile,
  ]);
  for (const scenario of [
    "long",
    "youtube",
    "recovery",
    "local",
    "srt",
    "cloud",
  ]) {
    const cloud = scenario === "cloud" || scenario === "long";
    rejectVideo = scenario === "recovery";
    const before = audioCalls;

    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(20000);
    page.on("pageerror", (err) => console.error(err));
    await page.route("**/api/**", async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === "/api/transcribe")
        assert.ok(route.request().postDataBuffer().length <= 90 * 16000 * 2);
      const res = await route.fetch({
        url:
          "http://127.0.0.1:" + server.address().port + u.pathname + u.search,
      });
      if (!res.ok() && !rejectVideo)
        console.error(
          u.pathname,
          res.status(),
          route.request().postDataBuffer()?.length,
          await res.text(),
        );
      await route.fulfill({ response: res });
    });
    await page.goto("http://localhost:3000");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Clip length").selectOption("short");
    if (scenario === "youtube" || scenario === "recovery") {
      await page.getByText("YouTube URL", { exact: true }).click();
      await page.getByLabel("YouTube video URL").fill(link);
      await page.getByText("Find peak moments").click();
      if (!rejectVideo) {
        await page.getByText("86/100 · Recommended").waitFor();
        assert.equal(
          await page.getByText(/Open at 2s/).getAttribute("href"),
          watch + "&t=2s",
        );
        await page.route("https://www.youtube.com/embed/**", (route) =>
          route.fulfill({ body: "test player", contentType: "text/html" }),
        );
        await page.getByText("Preview on YouTube").click();
        assert.match(
          await page.locator("iframe").getAttribute("src"),
          /start=2&end=12/,
        );
        assert.ok(
          await page.getByText("Edit clip", { exact: true }).isDisabled(),
        );
        await page.locator("article input").check();
        await page.getByText("Save project").click();
        await page.getByText(/Project saved/).waitFor();
        await page.reload();
        await page.waitForLoadState("networkidle");
        await page.getByLabel("My projects").click();
        await page.getByText(/O7ezYlMri3w/).click();
        await page.getByText("Preview on YouTube").waitFor();
        await page.locator("input[type=file]").setInputFiles(file);
        await page.getByText("Preview cut").click();
        await page.waitForFunction(
          () => document.querySelector("video")?.currentTime === 2,
        );
        await page.getByText("Edit clip", { exact: true }).click();
        await page.getByText("Review queue").click();
        await page.getByText("Render clips").click();
        await page
          .getByText("9:16 and duration verified")
          .waitFor({ timeout: 180000 });
        console.log(
          "No captions: canonical URL, preview bounds, save, reconnect and MP4 verified",
        );
        await page.close();
        continue;
      }
      await page.getByText("Choose recording").waitFor();
      assert.equal(await page.locator("details[open]").count(), 0);
    }
    if (scenario === "local" || rejectVideo) {
      const chunks = fixture.map((c) => ({
        timestamp: [c.start, c.end],
        text: c.text,
      }));
      await page.route("**/core/transformers.min.js", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: rejectVideo
            ? 'throw Error("offline");'
            : 'export const env={backends:{onnx:{wasm:{}}}}; export async function pipeline(){return async(audio)=>{if(!audio.some(v=>v>0))throw Error("No PCM");return {chunks:' +
              JSON.stringify(chunks) +
              "}}}",
        }),
      );
    }
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles(scenario === "long" ? longFile : file);
    if (cloud) await page.getByLabel("Use cloud transcription").check();
    if (scenario === "srt") {
      await page.getByText("Paste transcript or captions").click();
      await page
        .locator("textarea")
        .fill(
          fixture
            .map(
              (c) =>
                "00:00:" +
                String(c.start).padStart(2, "0") +
                ".000 --> 00:00:" +
                String(c.end).padStart(2, "0") +
                ".000\n" +
                c.text,
            )
            .join("\n\n"),
        );
    }
    await page.getByText("Find peak moments").click();
    if (rejectVideo) {
      await page.getByText("Transcribe audio in the cloud and retry").waitFor();
      assert.equal(audioCalls, before);
      await page.getByText("Transcribe audio in the cloud and retry").click();
    }
    await page.getByText("86/100 · Recommended").waitFor();
    if (scenario === "long") {
      assert.equal(audioCalls - before, 2);
      assert.match(prompts.at(-1), /92,97,"Why do we feel alone/);
      console.log(
        "Two audio sections decoded with absolute timestamps verified",
      );
      await page.close();
      continue;
    }
    assert.equal(audioCalls - before, cloud || rejectVideo ? 1 : 0);
    assert.match(prompts.at(-1), /"second":5/);
    await page.getByText("Preview cut").click();
    await page.waitForFunction(
      () => document.querySelector("video")?.currentTime === 2,
    );
    await page.locator("article input").check();
    await page.getByText("Edit clip", { exact: true }).click();
    await page.getByText("Review queue").click();
    if (cloud) {
      await page.getByText("Render clips").click();
      await page
        .getByText("9:16 and duration verified")
        .waitFor({ timeout: 180000 });
      const download = page.waitForEvent("download");
      await page.getByText("MP4", { exact: true }).click();
      const output = await (await download).path();
      const stream = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-show_streams",
          "-of",
          "json",
          output,
        ]),
      ).streams[0];
      assert.equal(stream.width, 720);
      assert.equal(stream.height, 1280);
      assert.ok(Math.abs(Number(stream.duration) - 10) < 0.1);
    }
    console.log(
      cloud
        ? "Audio extraction, transcription request, scoring and 10s MP4 verified"
        : scenario + " timing, sound peak and preview verified",
    );
    await page.close();
  }
} finally {
  globalThis.fetch = original;
  server.close();
  await browser.close();
  rmSync(source, { recursive: true, force: true });
}
