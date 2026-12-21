# Holy Word — Gospel Shorts Studio

This npm workspace contains the Next.js studio in `frontend` and the Express API in `backend`. Use Node.js 24 and npm 11 at the repository root.

```sh
npm ci
npm run dev
```

Next.js listens on port 3000 and proxies `/api/*` to Express on port 4000. Check the API with `curl -fsS http://127.0.0.1:4000/health`. The development and build scripts copy FFmpeg and Transformers browser assets from locked packages into the ignored `frontend/public/core` directory. Native CUDA is unnecessary for browser inference. Set `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` during installation if the native optional CUDA download is unavailable.

## Try the studio

1. Choose a ministry profile and a local video. Paste timed SRT or WebVTT, or paste a transcript with at least three complete sentences. Plain text is spread across the source duration. Timed cues preserve start and end times with word timing interpolated inside each cue.
2. Without pasted text, local video uses Whisper Tiny in a worker. This requires access to Hugging Face and its model CDN. For sources longer than an hour, provide captions to limit memory. YouTube links use public captions when accessible. YouTube can restrict transcript requests from hosting providers. Attach a corresponding authorized local file to preview and render.
3. Check each suggested excerpt, citation, translation and hook. References extracted from speech are marked unverified. A sentence or pause can be an imperfect boundary for a thought. The preview approximates visual effects. The rendered MP4 contains the final effects and normalized audio when enabled.
4. Save projects to reopen the latest ten from this browser. Reattach media after reload. Download generated covers before closing. The server receives transcript text, profile and metadata. Gemini receives text for analysis and image prompts when enabled. Original media and rendered files remain in the browser.
5. Keep the tab open during export. Large sources and ZIP files can exceed browser memory even with a single FFmpeg worker. Download individual clips or select fewer at a time on constrained devices.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

To run the end-to-end check, start the production servers in separate terminals with `npm start -w backend` and `npm start -w frontend` after the build. Leave Atlas and Gemini unset for this test. Run `node tests/studio.mjs` from the root with FFmpeg, FFprobe and Chromium installed. Set `CHROMIUM_PATH` if it differs from `/usr/bin/chromium`. The check creates a temporary video and verifies project recovery, single and batch editing, ZIP contents, codecs, dimensions and durations.

## Deployment

* **Render** — deploy the root blueprint in `render.yaml` or use its build and start commands. Render supplies `PORT`. Copy `backend/.env.example` to `backend/.env` for local overrides. Configure `MONGODB_URI` with an Atlas connection string including a database name, a scoped database user and Atlas network access for Render egress. Without it, project saves use browser storage. Set `GEMINI_API_KEY` for AI analysis and Nano Banana. Choose available models using `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL`. Missing keys or provider failures activate sentence ranking, templated SEO and Canvas PNGs.
* **Vercel** — set the project root to `frontend`, enable files outside the root for shared schema types and npm workspaces, use Node 24, install with `cd .. && npm ci` and build with `npm run build`. Set `API_ORIGIN` to the HTTPS Render origin without a trailing slash before building. For local overrides use `frontend/.env.local` based on `frontend/.env.example`. Optional `NEXT_PUBLIC_ADSENSE_CLIENT_ID` reserves a fixed ad placeholder. Live ad serving requires approved ad units and compatibility testing with COEP. To replace the header mark add `frontend/public/images/holyword-logo.png` and set `NEXT_PUBLIC_LOGO=custom`. Never expose Atlas or Gemini credentials to the frontend.
* **Before public access** — use HTTPS, confirm `crossOriginIsolated`, and test provider access with real captions and a private test project. Project access uses a random browser-held bearer token whose digest scopes Atlas records. Clearing site data loses access. There is no cross-device account recovery. Protect public paid endpoints with a gateway or identity provider and enforce provider quotas. The built-in per-process IP limits can group requests behind a proxy. Review consent, retention, and FFmpeg GPL distribution obligations before publication.
