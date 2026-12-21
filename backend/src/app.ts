import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { Project, MinistryProfile } from "./models.js";
import { project, input, short } from "./schema.js";
import { analyze } from "./analysis.js";
import { Invalid, SourceRequired, gemini } from "./provider.js";
import { transcribe } from "./speech.js";
export const app = express();
app.use(helmet());
// Configure only for a known reverse proxy chain. Express otherwise uses the peer IP.
if (/^[1-5]$/.test(process.env.TRUST_PROXY_HOPS || "")) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
}
const throttled = { error: "Too many requests. Wait a minute and retry." };
app.get("/health", (_, res) => {
  const ready =
    !process.env.MONGODB_URI || mongoose.connection.readyState === 1;
  res
    .status(ready ? 200 : 503)
    .json({ ready, storage: process.env.MONGODB_URI ? "atlas" : "browser" });
});
app.use(
  "/api",
  rateLimit({ limit: 60, windowMs: 60000, message: throttled }),
  express.json({ limit: "4mb" }),
);
app.post(
  "/api/transcribe",
  rateLimit({ limit: 20, windowMs: 60000, message: throttled }),
  express.raw({ type: "application/octet-stream", limit: 2880000 }),
  async (req, res) => {
    res
      .set("Cache-Control", "no-store")
      .json(await transcribe(req.body, req.query.language));
  },
);
app.post(
  "/api/analyze-transcript",
  rateLimit({
    limit: 12,
    windowMs: 60000,
    message: throttled,
    skip: (req) => !req.body?.url,
  }),
  async (req, res) => {
    res
      .set("Cache-Control", "no-store")
      .json(await analyze(input.parse(req.body)));
  },
);
app.post(
  "/api/generate-thumbnail",
  rateLimit({ limit: 12, windowMs: 60000, message: throttled }),
  async (req, res) => {
    const { topic, hookText, aspect } = z
      .strictObject({
        topic: short,
        hookText: short,
        aspect: z.enum(["9:16", "16:9"]),
      })
      .parse(req.body);
    const prompt =
      "Create a cinematic " +
      aspect +
      " Gospel thumbnail. Golden sunrise over blue mountains, dramatic light, readable high-contrast typography. Topic: " +
      topic +
      ". Exact headline: " +
      hookText;
    let imageUrl = null;
    if (process.env.GEMINI_API_KEY)
      try {
        const parts = await gemini(
          process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
          prompt,
          {
            responseModalities: ["TEXT", "IMAGE"],
            imageConfig: { aspectRatio: aspect },
          },
        );
        const image = parts.find((x) => x.inlineData)?.inlineData;
        if (image && /^image\/(png|jpeg|webp)$/.test(image.mimeType))
          imageUrl = "data:" + image.mimeType + ";base64," + image.data;
      } catch {
        console.warn("Using canvas fallback");
      }
    res.json({ prompt, imageUrl });
  },
);
app.use("/api/projects", (req, res, next) => {
  const token = req.get("authorization")?.replace(/^Bearer /, "");
  if (!token || !z.uuid().safeParse(token).success) {
    res.sendStatus(401);
    return;
  }
  res.locals.owner = createHash("sha256").update(token).digest("hex");
  next();
});
app.post("/api/projects", async (req, res) => {
  const data = project.parse(req.body);
  const owner = res.locals.owner;
  if (process.env.MONGODB_URI) {
    await MinistryProfile.updateOne(
      { owner },
      { $set: data.profile },
      { upsert: true },
    );
    await Project.updateOne(
      { owner, id: data.id },
      { $set: data },
      { upsert: true },
    );
  }
  res.json({ storage: process.env.MONGODB_URI ? "atlas" : "browser" });
});
app.get("/api/projects", async (_, res) => {
  res
    .set("Cache-Control", "private, no-store")
    .json(
      process.env.MONGODB_URI
        ? await Project.find(
            { owner: res.locals.owner },
            "-owner -_id -__v -createdAt -updatedAt",
          )
            .sort({ updatedAt: -1 })
            .limit(10)
            .lean()
        : [],
    );
});
const handler: express.ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return _next(err);
  if (
    err instanceof Invalid ||
    err instanceof z.ZodError ||
    err.status === 400 ||
    err.status === 413
  ) {
    res.status(err.status === 413 ? 413 : 400).json({
      ...(err instanceof SourceRequired ? { code: "SOURCE_REQUIRED" } : {}),
      error:
        err instanceof Invalid
          ? err.message
          : "Check input fields, lengths and timestamps.",
    });
    return;
  }
  res.status(503).json({ error: "Service unavailable. Please retry." });
};
app.use(handler);
