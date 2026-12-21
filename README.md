# Holy Word — Gospel Shorts Studio

This npm workspace contains the Next.js studio in `frontend` and the Express API in `backend`. Use Node.js 24 and npm 11 at the repository root.

```sh
npm ci
npm run dev
```

Next.js listens on port 3000 and proxies `/api/*` to Express on port 4000. Check the API with `curl -fsS http://127.0.0.1:4000/health`. The development and build scripts copy FFmpeg and Transformers browser assets from locked packages into the ignored `frontend/public/core` directory. Native CUDA is unnecessary for browser inference. Set `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` during installation if the native optional CUDA download is unavailable.

## Try the studio

1. Choose the spoken language and a ministry profile. For **YouTube URL**, paste a public video or completed livestream and select **AI clipping**. The API tries caption tracks for eight seconds. If they are missing, empty, malformed or too short, it sends only a canonical watch link plus the analysis prompt to Gemini's video input. The model returns timed speech for the chosen excerpts. Review these estimates before publishing. Use the bounded preview in compatible browsers or open YouTube at the start time. Attach your original recording to render MP4s on your device. The service does not download media from YouTube.
2. For **Upload video**, choose the original file and select **Find peak moments**. Whisper Tiny runs on the device in 90-second sections and needs access to Hugging Face and its model CDN. If a link is inaccessible, select **Use the video file instead**. If Whisper cannot load, the studio offers an explicit cloud retry. Manual text, SRT or WebVTT is optional and overrides speech recognition. Plain text is spread over the full duration. The server accepts up to 40,000 words within eight hours. Device memory, speech provider limits and the selected model's context window can reduce practical limits.
3. Check each suggested excerpt, citation, translation and hook. References extracted from speech are marked unverified. A sentence or pause can be an imperfect boundary for a thought. The preview approximates visual effects. The rendered MP4 contains the final effects and normalized audio when enabled.
4. Save projects to reopen the latest ten from this browser. Reattach media after reload. Download generated covers before closing. The server receives transcript text, profile and metadata. Gemini receives text for analysis and image prompts when enabled. Original media and rendered files remain in the browser.
5. Keep the tab open during export. Large sources and ZIP files can exceed browser memory even with a single FFmpeg worker. Download individual clips or select fewer at a time on constrained devices.

## AI clipping

The studio adapts the [AI Clipping Skill rubric and audio peak algorithm](https://github.com/social-media-skills/ai-clipping-skill/tree/1ad8906ca39f1a30d650f3e9f1e38baa99195c27/skills/ai-clipping-skill) for your own ministry footage. See the [MIT license](docs/ai-clipping-skill-LICENSE.txt). The studio stops at local export and does not post to accounts.

* Choose AI clipping, a duration range, the maximum number of clips and an optional focus. Gemini receives the timed transcript, ministry profile, focus and the strongest volume changes when available. Clip boundaries come from source word times. Scores cover hook (25), context (20), payoff (20), energy (15), specifics (10) and ending (10). The server rejects low scores, invalid ranges, duplicate hooks and overlapping cuts. Scores of 55–69 need review. Scores of 70+ are recommendations, not measured engagement.
* Review the exact transcript and play the cut before editing. Manual time edits clear the original score. The export step verifies frame size and duration. Select Basic for unscored sentence cuts with at least three thoughts.
* The optional cloud transcription switch sends 90-second mono audio sections (16 kHz PCM16) to the backend for transcription only. Set `GROQ_API_KEY` on Render for Whisper large v3 word timings. Otherwise the server uses Gemini and estimates word times within each phrase. Audio is processed in memory and excluded from MongoDB. Keep `GEMINI_API_KEY` configured for clip selection in either case.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

To run the end-to-end check, start the production servers in separate terminals with `npm start -w backend` and `npm start -w frontend` after the build. Leave Atlas and Gemini unset for this test. Run `node tests/studio.mjs` from the root with FFmpeg, FFprobe and Chromium installed. Set `CHROMIUM_PATH` if it differs from `/usr/bin/chromium`. The check creates a temporary video and verifies project recovery, single and batch editing, ZIP contents, codecs, dimensions and durations. Run `node tests/ai-clipping.mjs` for the captionless livestream, link recovery, speech and SRT paths. These checks simulate YouTube, Whisper and Gemini and use real FFmpeg for audio extraction, multi-part timing and video export.

## Deployment

* **Render** — deploy the root blueprint in `render.yaml` or use its build and start commands. Render supplies `PORT`. Copy `backend/.env.example` to `backend/.env` for local overrides. Configure `MONGODB_URI` with an Atlas connection string including a database name, a scoped database user and Atlas network access for Render egress. Without it, project saves use browser storage. Set `GEMINI_API_KEY` for AI analysis and Nano Banana. Choose available models using `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL`. Set `GEMINI_VIDEO_MODEL` only to override the text model for public YouTube analysis. Choose a model that supports YouTube video input, low media resolution and structured JSON output. Private, unprocessed, restricted or oversized videos may require a local file. Basic mode uses available captions or a local file. AI mode reports missing keys and provider errors. Choose Basic for sentence cuts without AI. Thumbnail generation can fall back to Canvas.
* **Vercel** — set the project root to `frontend`, enable files outside the root for shared schema types and npm workspaces, use Node 24, install with `cd .. && npm ci` and build with `npm run build`. Set `API_ORIGIN` to the HTTPS Render origin without a trailing slash before building. For local overrides use `frontend/.env.local` based on `frontend/.env.example`. Optional `NEXT_PUBLIC_ADSENSE_CLIENT_ID` reserves a fixed ad placeholder. Live ad serving requires approved ad units and compatibility testing with COEP. To replace the header mark add `frontend/public/images/holyword-logo.png` and set `NEXT_PUBLIC_LOGO=custom`. Never expose Atlas or Gemini credentials to the frontend.
* **Before public access** — use HTTPS, confirm `crossOriginIsolated`, and test provider access with real captions and a private test project. Project access uses a random browser-held bearer token whose digest scopes Atlas records. Clearing site data loses access. There is no cross-device account recovery. Protect public paid endpoints with a gateway or identity provider and enforce provider quotas. The built-in per-process IP limits can group requests behind a proxy. Configure `TRUST_PROXY_HOPS` only if every path to the service passes through the same verified number of trusted proxy hops. Review consent, retention, and FFmpeg GPL distribution obligations before publication.
