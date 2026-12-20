# Gospel Shorts Studio (`@holyword`) — Production-Ready Vibe Coding Documentation

**Standalone App Specification** | *Peak Gospel Moment Finder, Multi-Clip Viral Reel Studio, Nano Banana Thumbnail Engine & Ministry-Aware SEO*

---

## 1. Product Overview (PRD)

### Vision

Turn any long-form Gospel video (sermon, testimony, Bible study, podcast) via **YouTube link or video upload** into **1 or many complete-thought vertical viral Reels (9:16)** processed right on the **user's local device**, complete with **auto-burned kinetic captions, 3-second hook overlays, dynamic zoom/color effects, audio normalization**, **Nano Banana AI Thumbnail Designs**, and **Ministry-Personalized SEO Metadata Packs**—without ever cutting off the main topic or Scripture verse.

### Brand Identity & Logo (`@holyword`)

* **Brand Handle / Logo:** `@holyword`

  > **Asset Note:** I cannot directly download external image files into this markdown doc. Download your official `@holyword` logo PNG/SVG locally, place it at `/public/images/holyword-logo.png`, and reference it in your Navbar, Favicon, Footer, and optional Reel corner watermark.
* **Theme Direction:** Clean, modern, trustworthy **White & Blue** design system with subtle warm gold/indigo accents for Scripture highlights and high-energy actions.

### Visual Design System (White & Blue Modern Palette)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Primary Background** | `#FFFFFF` | Main app canvas & clean workspace |
| **Secondary Surface** | `#F8FAFC` | Sidebar, subtle card panels, modals |
| **Primary Blue** | `#2563EB` | Main CTAs, active tabs, links |
| **Deep Royal Blue** | `#1E3A8A` | Headings, navbar brand accents, hover states |
| **Soft Sky Tint** | `#EFF6FF` | Selected clip cards, info banners, pill backgrounds |
| **Scripture Gold Accent** | `#D97706` / `#FEF3C7` | Exact Bible verse badges (`[SCRIPTURE]`) |
| **Success Emerald** | `#059669` | Processing complete, copy confirmation |
| **Body Text** | `#0F172A` / `#475569` | High-contrast readable primary & secondary text |
| **Border Subtle** | `#E2E8F0` | Clean card dividers without heavy shadows |

* **Typography:** `Inter` or `Plus Jakarta Sans` (clean, modern, highly legible on mobile and desktop).
* **UX Principles:** Mobile-first responsive grid (collapses gracefully into a bottom-sheet / tab layout on phones), crisp rounded cards (`rounded-2xl`), skeleton loaders instead of blank screens, and subtle micro-animations on copy/export actions.

---

## 2. Core User Flow (Screen-by-Screen)

### Screen 1: Auth & Ministry Profile Setup (`/onboarding`)

* Users sign in and fill out a quick **Ministry Profile** (stored in MongoDB):
  * Ministry / Channel Name (e.g., *Grace Fellowship Vijayawada*)
  * Pastor / Speaker Name
  * Primary Language(s) (*English, Telugu, Hindi, Tamil, Malayalam, etc.*)
  * Default Hashtags, Social Links & WhatsApp/YouTube Handle
  * Denomination / Audience Focus (*Youth, Family, Outreach, Worship, Bible Study*)
* *Why:* Automatically personalizes every generated **Title, Description, Hashtags, and Pinned Comment** to match the creator's actual ministry.

### Screen 2: Landing & Input Hub (`/`)

* Clean White & Blue hero with `@holyword` logo and responsive layout.
* **Non-intrusive Google AdSense Banner** (top/bottom placement that never blocks inputs).
* **Two Input Tabs:**
  1. **Paste YouTube URL** (auto-fetches title, thumbnail, duration, and captions via Render backend).
  2. **Upload Video/Audio** (MP4/MOV/MP3 — **stays on the user's local device**; never uploaded to your Render server!).
* **Controls:** Language, Clip Length (*Flexible 30–75s \[Recommended\]*, *15–45s*, *60–90s*), Tone (*Bold Truth, Devotional, Youth, Testimony*).
* **Primary CTA:** `Find Peak Gospel Moments`

### Screen 3: Processing State (Inline Progress)

1. Extracting transcript & word-level timestamps
2. Fetching Ministry Profile context from MongoDB
3. Detecting Complete Thoughts & Scripture references (3–8 peak moments)
4. Generating Viral Hook text, Nano Banana thumbnail prompts & Ministry SEO Metadata

### Screen 4: Peak Moments Picker (`1` or `Many` Selection)

* Displays 3–8 ranked Peak Moment cards showing **Impact Score (`94/100`)**, **Topic**, **Timestamp (`14:22 – 15:18`)**, **Scripture Badge**, and *Why it works*.
* **Quantity Selector:** Checkboxes on every card so the user can toggle between **Single Clip Mode (1 reel)** or **Batch Mode (select 2, 3, 5, or "Select All")**.
* **Primary CTA:** `Open Viral Reel Studio (N Selected)` (disabled if `0` clips are checked).

### Screen 5: Viral Reel Studio (Per-Clip Editor — `/project/[id]`)

* **Left Column (Selected Clips Queue):** Switch between the 1 or many selected clips to customize each independently.
* **Right Column (Active Clip Studio — 3 Tabs):**
  1. **Viral Reel Preview & Effects Tab:**
     * Live 9:16 preview player with `±5s` boundary nudge buttons.
     * **Viral Hook Title** (0–3s high-contrast banner overlay).
     * **Caption Style Preset:** `Bold Gold` (word-by-word highlight), `Clean White Box`, or `Telugu Ramabhadra Display`.
     * **Effects Toggles:** `Auto Punch-In Zoom`, `Warm Gospel Color Grade`, `Normalize Audio (-14 LUFS)`, and `Add @holyword Corner Logo`.
     * Download standalone `.SRT` or `.ASS` subtitle file.
  2. **Nano Banana Thumbnail Studio Tab:**
     * Sends the clip hook, speaker/topic summary, and aspect ratio (`9:16` cover or `16:9` thumbnail) to **Nano Banana (Gemini native image generation)** via the Render backend.
     * Offers style presets: *Modern Blue Minimal*, *Bold Hook (White/Yellow)*, *Warm Devotional*, *Scripture Spotlight*.
     * Live preview + **1-Click Download PNG** + option to regenerate with tweaked headline text.
  3. **Ministry SEO Metadata Pack Tab:**
     * Automatically injects the account's **Ministry Name, Pastor/Speaker, Default Links, and Regional Hashtags** into:
       * 3 Title Options (Curiosity, Direct Truth, Verse-based)
       * SEO Description (summary + Scripture ref + Ministry footer)
       * Hashtags & YouTube Tags
       * Pinned Comment (engagement question / prayer request)
       * WhatsApp Status Caption

### Screen 6: Sequential Render Queue & Download Hub

* Processes selected clips **sequentially (`concurrency = 1`)** inside a Web Worker using `FFmpeg.wasm` so browser RAM stays safe.
* Live progress bar per clip: `Trimming → Burning Captions → Applying Effects → Packaging PNG + SEO`.
* **1-Click Export:** Download each reel individually (`clip-01-viral.mp4` + `thumbnail-01.png` + `metadata-01.txt`), or bundle all completed clips into a single **`.ZIP` archive (`JSZip`)** right in the browser.

---

## 3. Viral Reel Effects & Caption Pipeline (Zero-Budget Local `FFmpeg.wasm`)

Instead of paying for cloud GPU rendering, every viral effect runs inside the user's browser via `FFmpeg.wasm`:

| Viral Reel Feature | How It Works Locally | FFmpeg Filter / Approach |
| :--- | :--- | :--- |
| **9:16 Vertical Smart Crop** | Converts 16:9 sermon video to vertical `1080x1920` (or `720x1280` on phones to save RAM). | `-vf "crop=ih*9/16:ih,scale=720:1280"` |
| **3-Second Hook Overlay** | Displays a bold, high-contrast hook banner during `0–3s` to stop scrolling. | ASS subtitle layer with `\fade(150,250)` & top alignment (`Alignment=8`) |
| **Kinetic / Highlighted Captions** | Burns word-by-word or line-by-line **`.ASS` (Advanced SubStation Alpha)** subtitles with custom colors and outline—supporting English, Telugu, Hindi, and Tamil fonts via `fontsdir`. | `-vf "ass=captions.ass:fontsdir=/fonts"` (ASS uses `&HAABBGGRR` color format) |
| **Dynamic Punch-In Zoom** | Subtle slow zoom or jump-cut emphasis on the opening hook or Bible verse. | `zoompan` filter on short segments or `scale` + `crop` keyframe pulse |
| **Clean Color & Glow Polish** | Lifts flat mobile/church lighting with balanced contrast and slight warmth. | `eq=contrast=1.08:saturation=1.12:brightness=0.02` |
| **Audio Loudness Normalization** | Balances quiet preaching audio to mobile social-media loudness (EBU R128). | `-af loudnorm=I=-14:TP=-1.5:LRA=11` |
| **Optional Watermark** | Overlays `/images/holyword-logo.png` cleanly in a corner. | `-filter_complex "overlay=W-w-24:24"` |

> **Critical Encoding Note:** Always place `-ss <start>` **before** `-i input.mp4` so trimmed clip timestamps and `.ASS` caption timestamps stay in sync. Use `-preset veryfast -crf 23 -pix_fmt yuv420p -movflags +faststart` for fast playback on Instagram Reels and YouTube Shorts.

---

## 4. Production Technical Architecture

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + Tailwind CSS + Lucide Icons | White & Blue responsive UI, multi-clip picker, Viral Reel Studio, AdSense slots |
| **Local Video Engine** | `@ffmpeg/ffmpeg` (`FFmpeg.wasm`) + `JSZip` | Sequential batch trim, 9:16 crop, `.ASS` captions, effects & `.ZIP` export on user's device |
| **Backend API** | Node.js / Express (or FastAPI) on **Render** | Transcript extraction, AI calls, Nano Banana image proxy, auth & CRUD |
| **Database** | **MongoDB Atlas** (Text & Metadata Only) | Stores Users, Ministry Profiles, Projects, Transcripts, Clips & `ViralReelConfig` (NO raw videos!) |
| **AI Text Engine** | Gemini 2.5 Flash (via Render backend) | Complete Thought clipping + Viral Hook + Ministry-aware SEO JSON generation |
| **Thumbnail Engine** | **Nano Banana** (Gemini Image Generation API) | Generates custom, high-contrast 9:16 & 16:9 Gospel thumbnails |
| **Monetization** | **Google AdSense** | Responsive ad units on Landing, Processing wait screen, and Results sidebar |

### MongoDB Collections (Text-Only Schema)

* `users`: `{ _id, email, passwordHash/oauthId, createdAt }`
* `ministry_profiles`: `{ _id, userId, ministryName, pastorName, languages[], audienceFocus, defaultHashtags[], footerLinks, youtubeHandle }`
* `projects`: `{ _id, userId, sourceType: 'youtube'|'local', sourceUrl, title, duration, detectedLanguage, status, createdAt }`
* `clips`: Uses the `ViralReelConfig` structure below:

```typescript
export interface ViralReelConfig {
  clipId: string;
  projectId: string;
  selected: boolean;          // true if picked for Single or Batch render
  rank: number;
  score: number;              // 0-100 impact score
  topic: string;
  startTime: number;          // seconds
  endTime: number;            // seconds
  scriptureReference?: string;
  whyItWorks: string;
  hookText: string;           // 0-3s viral hook banner
  captionStyle: 'bold_gold' | 'clean_box' | 'telugu_display';
  effects: {
    punchZoom: boolean;
    gospelColorGrade: boolean;
    normalizeAudio: boolean;
    watermarkLogo: boolean;   // overlays /images/holyword-logo.png
  };
  assSubtitleContent: string; // generated .ASS string (UTF-8, shifted to 00:00:00)
  thumbnailPrompt: string;    // sent to Nano Banana API
  thumbnailUrl?: string;
  seoMetadata: {
    titles: string[];
    description: string;
    scriptureRef?: string;
    hashtags: string[];
    pinnedComment: string;
    whatsappCaption: string;
  };
  renderStatus: 'queued' | 'processing' | 'done' | 'failed';
}
```

---

## 5. Google Ads (AdSense) Integration Plan

* **Where to Place Ads (High Viewability, Low Annoyance):**
  1. **Landing Page Bottom Banner:** Responsive horizontal display ad below the input card.
  2. **Processing Screen Card:** Clean rectangular ad shown during the 10–20s AI analysis wait (and during local `FFmpeg.wasm` batch rendering — highest RPM spot!).
  3. **Results Dashboard Footer / Sidebar:** Subtle sticky sidebar ad on desktop, bottom banner on mobile.
* **Policy Guardrails:**
  * Never place ads inside the `Download MP4`, `Download PNG`, `Download .ZIP`, or `Generate Viral Reels` button areas (avoids accidental clicks / AdSense bans).
  * Keep privacy policy, terms of service, and cookie consent banner live before applying for AdSense approval.
  * Reserve fixed `min-height` containers for Google Ads to eliminate layout shift (CLS).

---

## 6. Comprehensive QA, Edge-Case & Stress Testing Plan

Before launching publicly, run every scenario below to catch hidden bugs early:

### A. Functional & Edge-Case Scenarios

* **YouTube URL Variations:** Test standard `watch?v=`, shortened `youtu.be/`, mobile `m.youtube.com`, live stream URLs, private/unlisted videos, and videos with **auto-captions disabled**.
* **Local Video Edge Cases:** Very short videos (< 60s), huge files (> 500MB), unsupported codecs (HEVC/MKV vs H.264 MP4), vertical vs horizontal source videos, videos with silent intros or music-only sections.
* **Empty Selection Guard:** Disable the **`Generate Viral Reels`** button when `0` clips are checked, and confirm before discarding unsaved edits when switching tabs.
* **Multilingual & Unicode (Telugu / Hindi / Tamil):** Ensure Noto/Ramabhadra `.ttf` font files are loaded into `FFmpeg.wasm`'s virtual filesystem (`ffmpeg.writeFile('/fonts/Ramabhadra.ttf', ...)`) so Telugu/Hindi/Tamil captions don't render as empty squares. Verify MongoDB UTF-8 storage and `.SRT`/`.ASS` download encoding.
* **Audio/Video Drift on Trimmed Clips:** Verify that `.ASS` timestamps are shifted relative to `00:00:00` of the trimmed clip (subtract `startTime` from every word timestamp).
* **Boundary Math:** Ensure `startTime >= 0`, `endTime <= videoDuration`, `endTime - startTime >= 5s`, and `±5s` nudges never produce negative timestamps.
* **Ministry Profile Missing:** Verify SEO metadata still generates cleanly with sensible defaults if a new user skips filling out Pastor Name or Default Hashtags.

### B. Stress & Performance Testing

* **Mobile Memory Crash (`FFmpeg.wasm`):** On phones, cap output resolution at `720x1280` and enforce **sequential processing (`concurrency = 1`)**—never run two `FFmpeg.wasm` encodes in parallel. Test a 10–15 minute MP4 on a **low-end Android phone (4GB RAM)** and clean up virtual FS buffers after each clip export.
* **Render Cold-Start & Timeout:** Free/starter Render instances sleep after inactivity—add a lightweight `/health` ping, friendly waking-up loader, and clear retry buttons on 502/504 timeouts.
* **Concurrent Requests:** Simulate 20–50 simultaneous requests to `/api/analyze` and `/api/thumbnail`; implement rate limiting (`express-rate-limit`) and request queuing so you don't blow through Gemini / Nano Banana API limits.
* **MongoDB Growth:** Index `userId` and `projectId`, cap raw transcript field sizes if needed, and verify pagination on the user's saved projects list.

### C. Security & Bug-Hunting Checklist

* **Never expose API keys on frontend:** Gemini, Nano Banana, and MongoDB URIs must live *only* in Render environment variables.
* **Strict CORS:** Allow requests only from your production frontend domain + `localhost` during dev.
* **Sanitize AI JSON Output:** Always wrap `JSON.parse()` in a `try/catch` with schema validation (Zod) and automatic strip of markdown ```` ```json ```` fences so malformed AI responses never crash the UI.
* **Input Validation:** Reject invalid URLs, script tags in Ministry Name fields (XSS protection), and oversized request bodies.

---

## 7. Vibe Coding Build Sequence (Step-by-Step)

1. **Step 1 — Next.js Frontend & White/Blue Theme:** Scaffold Next.js App Router + Tailwind with the exact color tokens above, `@holyword` logo in `/public/images/holyword-logo.png`, mobile-first responsive shell, and AdSense placeholder component.
2. **Step 2 — Render Backend + MongoDB Connection:** Build Express/FastAPI server on Render with `/health`, Mongoose/Motor schemas (`users`, `ministry_profiles`, `projects`, `clips` using `ViralReelConfig`), CORS, and rate limiting.
3. **Step 3 — Ministry Profile & Auth:** Build `/onboarding` form and persist ministry details to MongoDB.
4. **Step 4 — Transcript & Complete Thought Analyzer:** Connect YouTube caption extraction + Gemini 2.5 Flash prompt (injecting Ministry Profile into the SEO prompt) with Zod validation.
5. **Step 5 — Multi-Clip Picker & `.ASS` Caption Generator:** Build the `1` or `Many` selection screen + TypeScript `.ASS` generator (3-second hook banner, timestamp shifting relative to `startTime`, Telugu/English font support).
6. **Step 6 — Sequential Local Video Engine (`FFmpeg.wasm` + `JSZip`):** Add Web Worker batch renderer (`concurrency = 1`) with 9:16 crop, `.ASS` burn-in, punch-zoom, color grade, `loudnorm`, `@holyword` watermark, and `.ZIP` export.
7. **Step 7 — Nano Banana Thumbnail Studio:** Wire `/api/thumbnail` on Render to Nano Banana with 4 Gospel style presets, aspect ratio toggle (`9:16` / `16:9`), and PNG download.
8. **Step 8 — QA & Stress Pass:** Run through every item in Section 6 above, fix any hidden bugs, then connect live Google AdSense publisher ID.
