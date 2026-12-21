"use client";
import { useState, useRef, useEffect, Fragment } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronDown,
  Clapperboard,
  CloudUpload,
  Download,
  FileText,
  FolderOpen,
  Globe2,
  Link2,
  LockKeyhole,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  Video,
  X,
} from "lucide-react";
import { AdBanner } from "./AdBanner";
import { Moment, Rendered } from "./Moments";
import { overlapping } from "../lib/cut";
import { YouTubePreview, youtubeId } from "./YouTubePreview";
import { Editor } from "./Editor";
import { api, download } from "../lib/client";
import {
  inspectAudio,
  useViralReelRenderer,
} from "../lib/useViralReelRenderer";
import type {
  Profile,
  ProjectData,
  ViralReelConfig,
  Word,
} from "../lib/assGenerator";
const initial: Profile = {
  name: "Holy Word",
  language: "English",
  handle: "@holyword_2023",
  audience: "Youth & young adults",
};
const steps = ["Project setup", "Peak moments", "Reel studio", "Export"];
function saved(): ProjectData[] {
  return JSON.parse(localStorage.getItem("hw-projects") || "[]");
}
function Brand() {
  return (
    <div className="row brand">
      {process.env.NEXT_PUBLIC_LOGO === "custom" ? (
        <img
          className="w-10 h-10 object-contain"
          src="/images/holyword-logo.png"
          alt=""
        />
      ) : (
        <svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
          <rect width="44" height="44" rx="13" fill="#0B57D0" />
          <path
            d="M22 7V23M16 13H28"
            stroke="#F4C430"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            fill="white"
            d="M7 17Q16 17 21 25V35Q15 29 7 29ZM37 17Q28 17 23 25V35Q29 29 37 29Z"
          />
        </svg>
      )}
      <div>
        Holy <span>Word</span>
      </div>
    </div>
  );
}
export default function Home() {
  const [step, setStep] = useState(0),
    [profile, setProfile] = useState(initial),
    [youtube, tab] = useState(false);
  const [url, link] = useState(""),
    [file, attach] = useState<File>(),
    [video, src] = useState(""),
    [duration, lengthOf] = useState(0);
  const [transcript, paste] = useState(""),
    [project, update] = useState<ProjectData>(),
    [current, edit] = useState(0);
  const [message, notify] = useState(""),
    [mode, explain] = useState(""),
    [pending, wait] = useState(""),
    [dirty, mark] = useState(false);
  const [method, setMethod] = useState("ai"),
    [length, setLength] = useState("standard"),
    [count, setCount] = useState(5),
    [focus, setFocus] = useState(""),
    [cloud, setCloud] = useState(false);
  const cache = useRef<{
    file: File;
    language: string;
    operation: "levels" | "local" | "cloud";
    result: Awaited<ReturnType<typeof inspectAudio>>;
  } | null>(null);
  const [library, list] = useState<ProjectData[]>(),
    [open, expand] = useState(false);
  const [retryCloud, offerCloud] = useState(false);
  const [linkedFile, setLinkedFile] = useState<File>();
  const covers = useRef(new Map<ViralReelConfig, Blob>());
  const { render, progress, outputs, clear } = useViralReelRenderer();
  const busy = !!(pending || progress);
  const clips = project?.clips || [],
    selected = clips.filter((c) => c.selected);
  const overlap = overlapping(selected);
  const invalid =
    overlap ||
    selected.some((c) => !c.hookText.trim() || c.endTime > duration + 0.05);
  useEffect(() => {
    try {
      const p = localStorage.getItem("hw-profile");
      if (p) setProfile(JSON.parse(p));
    } catch {
      notify("Browser storage unavailable.");
    }
  }, []);
  useEffect(() => {
    lengthOf(0);
    src("");
    if (!file) return;
    const object = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration)) {
        lengthOf(v.duration);
        src(object);
      } else notify("Cannot read duration.");
    };
    v.onerror = () =>
      notify("This browser cannot preview this video. Try an H.264 MP4.");
    v.src = object;
    return () => {
      v.onloadedmetadata = null;
      v.onerror = null;
      URL.revokeObjectURL(object);
    };
  }, [file]);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty || busy) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);
  function go(n: number) {
    setStep(n);
    notify("");
    window.scrollTo(0, 0);
  }
  function reset() {
    covers.current.clear();
    clear();
    edit(0);
    explain("");
    mark(false);
    update(undefined);
  }
  function discard() {
    return !dirty || confirm("Discard unsaved project edits?");
  }
  function choose(f?: File) {
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      notify("Select a video file.");
      return;
    }
    notify("");
    cache.current = null;
    offerCloud(false);
    setCloud(false);
    if (step === 0) {
      if (file || youtube) paste("");
      tab(false);
      link("");
      expand(false);
      mark(true);
    } else setLinkedFile(f);
    lengthOf(0);
    src("");
    attach(f);
    clear();
  }
  async function run(label: string, fn: () => Promise<void>) {
    wait(label);
    notify("");
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait("");
    }
  }
  function patch(p: Partial<Profile>) {
    setProfile({ ...profile, ...p });
    mark(true);
  }
  function change(next: ViralReelConfig[]) {
    if (project) {
      next.forEach((c, i) => {
        const old = project.clips[i],
          blob = covers.current.get(old);
        if (old !== c && blob) {
          if (old.hookText === c.hookText && old.aspect === c.aspect)
            covers.current.set(c, blob);
          covers.current.delete(old);
        }
      });
      update({ ...project, clips: next });
      mark(true);
      clear();
    }
  }
  function analyze(useCloud = cloud) {
    if (
      project &&
      !confirm("Replace the current moments and edits with a new analysis?")
    )
      return;
    if (!transcript.trim() && (youtube ? !url.trim() : !file)) {
      notify(
        youtube
          ? "Enter a public YouTube link or choose the video file."
          : "Choose your video or switch to YouTube URL.",
      );
      return;
    }
    offerCloud(false);
    run("Finding peak moments…", async () => {
      const text = transcript.trim();
      let levels: number[] = [];
      let timed: Word[] | undefined;
      let engine = "";
      if (file && !youtube && (!text || method === "ai")) {
        if (!duration || duration > 28800)
          throw Error("Choose a playable recording of up to 8 hours.");
        const operation = text ? "levels" : useCloud ? "cloud" : "local";
        wait("Reading the audio track…");
        const prev = cache.current;
        try {
          if (
            !prev ||
            prev.file !== file ||
            prev.language !== profile.language ||
            prev.operation !== operation
          ) {
            const result = await inspectAudio(
              file,
              duration,
              profile.language,
              operation,
              wait,
            );
            cache.current = {
              file,
              language: profile.language,
              operation,
              result,
            };
          }
          const result = cache.current!.result;
          levels = result.levels;
          if (!text) {
            timed = result.words;
            engine = result.engine;
          }
        } catch (error) {
          if (operation === "local") offerCloud(true);
          if (operation !== "levels") throw error;
        }
      }
      wait(
        youtube && !text
          ? method === "ai"
            ? "Checking captions and analyzing the YouTube recording…"
            : "Checking YouTube captions…"
          : method === "ai"
            ? "Scoring hooks, context and payoffs…"
            : "Finding sentence cuts…",
      );
      const data = await api<{
        clips: ViralReelConfig[];
        words: Word[];
        mode: string;
        timing: string;
        sourceUrl?: string;
      }>("analyze-transcript", {
        profile,
        url: youtube ? url.trim() : "",
        transcript: text,
        words: timed,
        levels,
        method,
        length,
        count,
        focus: focus.trim(),
        duration: youtube ? undefined : duration || undefined,
      });
      reset();
      if (youtube) {
        attach(undefined);
        cache.current = null;
        src("");
        lengthOf(0);
      }
      setLinkedFile(youtube ? undefined : file);
      update({
        id: crypto.randomUUID(),
        profile,
        clips: data.clips,
        words: data.words,
        source: (
          data.sourceUrl ||
          (youtube ? url.trim() : file?.name) ||
          "Transcript"
        ).slice(0, 180),
      });
      explain(
        [
          data.mode,
          engine || data.timing,
          method === "ai" && !youtube && file
            ? levels.length
              ? "Audio energy analyzed"
              : "No audio levels available"
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
      );
      mark(true);
      go(1);
    });
  }
  function save() {
    if (!project) return;
    run("Saving…", async () => {
      const result = await api<{ storage: string }>("projects", project);
      localStorage.setItem("hw-profile", JSON.stringify(project.profile));
      if (result.storage === "browser")
        localStorage.setItem(
          "hw-projects",
          JSON.stringify(
            [project, ...saved().filter((p) => p.id !== project.id)].slice(
              0,
              10,
            ),
          ),
        );
      mark(false);
      notify(
        "Project saved " +
          (result.storage === "atlas" ? "to Atlas." : "in this browser.") +
          " Video and thumbnails stay in this session.",
      );
    });
  }
  function projects() {
    run("Opening projects…", async () => {
      list([...(await api<ProjectData[]>("projects")), ...saved()]);
    });
  }
  function load(p?: ProjectData) {
    if (!discard()) return;
    reset();
    cache.current = null;
    offerCloud(false);
    setCloud(false);
    attach(undefined);
    setLinkedFile(undefined);
    link("");
    paste("");
    list(undefined);
    tab(false);
    expand(false);
    if (p) {
      if (youtubeId(p.source)) {
        link(p.source);
        tab(true);
      }
      setProfile(p.profile);
      update(p);
      explain("Saved project · reconnect your local video");
      go(1);
    } else go(0);
  }
  const upload = (
    <input
      className="sr-only"
      type="file"
      accept="video/*"
      onChange={(e) => {
        choose(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
  return (
    <>
      <header>
        <nav className="nav">
          <Brand />
          <div className="grow" />
          <button
            aria-label="Studio"
            className={!library ? "active" : ""}
            disabled={busy}
            onClick={() => list(undefined)}
          >
            <Clapperboard />
            <span className="hidden sm:inline">Studio</span>
          </button>
          <button
            aria-label="My projects"
            className={library ? "active" : ""}
            disabled={busy}
            onClick={projects}
          >
            <FolderOpen />
            <span className="hidden sm:inline">My projects</span>
          </button>
          <div className="avatar">
            {profile.name
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
        </nav>
      </header>
      <main>
        {library ? (
          <>
            <div className="actions">
              <h2>My projects</h2>
              <button className="btn primary" onClick={() => load()}>
                New project
              </button>
            </div>
            {!library.length && (
              <p className="card">
                No saved projects yet. Save a project after finding peak
                moments.
              </p>
            )}
            {library.map((p) => (
              <button
                className="card w-full mt-3 justify-between [overflow-wrap:anywhere]"
                key={p.id}
                onClick={() => load(p)}
              >
                {p.source} · {p.clips.length} moments
                <ArrowRight />
              </button>
            ))}
          </>
        ) : (
          <>
            {step === 0 && (
              <div className="hero">
                <div className="row eyebrow">
                  <Sparkles size={17} fill="#f4c430" strokeWidth={1.6} />{" "}
                  AI-POWERED STUDIO
                </div>
                <h1>
                  Gospel <span>Shorts</span> Studio
                </h1>
                <p>Turn your sermons into powerful, shareable short videos.</p>
              </div>
            )}
            <div className="steps">
              {steps.map((s, i) => (
                <Fragment key={s}>
                  {i > 0 && <i />}
                  <button
                    className={"step " + (step === i ? "active" : "")}
                    disabled={busy || i > step}
                    onClick={() => go(i)}
                  >
                    <span className="num">{step > i ? <Check /> : i + 1}</span>
                    {s}
                  </button>
                </Fragment>
              ))}
            </div>
            {step === 0 ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  analyze();
                }}
              >
                <fieldset disabled={busy} className="grid2">
                  <section className="card">
                    <h2>
                      <span className="icon">
                        <UserRound size={21} />
                      </span>
                      Ministry profile
                    </h2>
                    <label>
                      Ministry name
                      <input
                        required
                        maxLength={100}
                        value={profile.name}
                        onChange={(e) => patch({ name: e.target.value })}
                      />
                    </label>
                    <label>
                      Default language
                      <div className="relative">
                        <Globe2
                          className="absolute left-3 top-3 text-slate-500"
                          size={18}
                        />
                        <select
                          style={{ paddingLeft: 39 }}
                          value={profile.language}
                          onChange={(e) =>
                            patch({
                              language: e.target.value as Profile["language"],
                            })
                          }
                        >
                          {[
                            "English",
                            "Telugu",
                            "Hindi",
                            "Tamil",
                            "Malayalam",
                          ].map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </select>
                      </div>
                    </label>
                    <label>
                      YouTube handle
                      <input
                        required
                        maxLength={80}
                        placeholder="@holyword_2023"
                        value={profile.handle}
                        onChange={(e) => patch({ handle: e.target.value })}
                      />
                    </label>
                    <label>
                      Target audience
                      <input
                        required
                        maxLength={160}
                        value={profile.audience}
                        onChange={(e) => patch({ audience: e.target.value })}
                      />
                    </label>
                  </section>
                  <section className="card">
                    <h2>
                      <span className="icon">
                        <Video size={21} />
                      </span>
                      Video source
                    </h2>
                    <div className="tabs">
                      {[false, true].map((y) => (
                        <button
                          type="button"
                          className={youtube === y ? "active" : ""}
                          key={String(y)}
                          onClick={() => {
                            if (y === youtube) return;
                            if (
                              transcript.trim() &&
                              !confirm(
                                "Clear the pasted transcript and switch video source?",
                              )
                            )
                              return;
                            paste("");
                            expand(false);
                            offerCloud(false);
                            tab(y);
                            notify("");
                          }}
                        >
                          {y ? (
                            <>
                              <Link2 />
                              YouTube URL
                            </>
                          ) : (
                            <>
                              <Upload />
                              Upload video
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                    {youtube ? (
                      <>
                        <label>
                          YouTube video URL
                          <input
                            type="url"
                            placeholder="https://www.youtube.com/watch?v=…"
                            value={url}
                            onChange={(e) => {
                              link(e.target.value);
                              if (url && transcript.trim()) paste("");
                              notify("");
                              mark(true);
                            }}
                          />
                        </label>
                        <p className="muted mt-3">
                          {method === "ai"
                            ? "For public videos and finished livestreams, we check captions first. If unavailable, Gemini analyzes the recording using its public link."
                            : "Basic mode needs public captions. Switch to AI clipping to analyze a recording without captions."}{" "}
                          Review cuts on YouTube. MP4 export uses the original
                          video on your device.
                        </p>
                        <label className="btn cursor-pointer">
                          {upload}
                          <Upload /> Use the video file instead
                        </label>
                      </>
                    ) : (
                      <label
                        className="drop"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (!busy) choose(e.dataTransfer.files[0]);
                        }}
                      >
                        {upload}
                        <span className="icon">
                          <CloudUpload size={26} />
                        </span>
                        {file ? (
                          <>
                            {file.name}
                            <small>
                              {duration.toFixed(1)} seconds · Click to replace
                            </small>
                          </>
                        ) : (
                          <>
                            <div>
                              Drag & drop video or{" "}
                              <span className="link">browse files</span>
                            </div>
                            <small>MP4, MOV or WebM</small>
                          </>
                        )}
                      </label>
                    )}
                    {file && !youtube && !transcript.trim() && (
                      <div className="mt-3">
                        <label className="row">
                          <input
                            type="checkbox"
                            checked={cloud}
                            onChange={(e) => {
                              setCloud(e.target.checked);
                              offerCloud(false);
                            }}
                          />
                          Use cloud transcription
                        </label>
                        <p className="muted">
                          {cloud
                            ? "Audio goes to the studio server and its speech provider in 90-second sections."
                            : "Whisper transcribes the audio on this device in 90-second sections. The first run downloads a model."}
                        </p>
                      </div>
                    )}
                    <details
                      open={open}
                      onToggle={(e) => expand(e.currentTarget.open)}
                      className="mt-5"
                    >
                      <summary>
                        <FileText />
                        Paste transcript or captions
                        <ChevronDown className="ml-auto" />
                      </summary>
                      <textarea
                        aria-label="Transcript"
                        maxLength={160000}
                        rows={5}
                        placeholder="Paste sermon text or timed SRT / WebVTT captions…"
                        value={transcript}
                        onChange={(e) => {
                          paste(e.target.value);
                          offerCloud(false);
                          mark(true);
                        }}
                      />
                      <small>
                        Optional. Pasted text takes priority over automatic
                        transcription. Plain text timing is estimated. Timed
                        captions are more accurate.
                      </small>
                    </details>
                    <div className="row mt-5 muted">
                      <LockKeyhole size={16} className="shrink-0" />
                      Video stays on your device. Analysis uses your profile,
                      transcript and available volume levels.
                    </div>
                  </section>
                </fieldset>
                <fieldset className="card mt-5" disabled={busy}>
                  <h2>
                    <span className="icon">
                      <Sparkles size={20} />
                    </span>
                    Clip selection
                  </h2>
                  <div className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
                    <label>
                      Method
                      <select
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                      >
                        <option value="ai">AI clipping</option>
                        <option value="basic">Basic sentence cuts</option>
                      </select>
                    </label>
                    {method === "ai" && (
                      <label>
                        Clip length
                        <select
                          value={length}
                          onChange={(e) => setLength(e.target.value)}
                        >
                          <option value="short">10–20 seconds</option>
                          <option value="standard">20–45 seconds</option>
                          <option value="extended">45–90 seconds</option>
                        </select>
                      </label>
                    )}
                    <label>
                      Maximum clips
                      <select
                        value={count}
                        onChange={(e) => setCount(Number(e.target.value))}
                      >
                        {Array.from({ length: 8 }, (_, i) => (
                          <option key={i}>{i + 1}</option>
                        ))}
                      </select>
                    </label>
                    {method === "ai" && (
                      <label>
                        Focus (optional)
                        <input
                          value={focus}
                          maxLength={240}
                          onChange={(e) => setFocus(e.target.value)}
                          placeholder="e.g. Hope in difficult times"
                        />
                      </label>
                    )}
                  </div>
                  <p className="muted mt-3">
                    {method === "ai"
                      ? "Gemini looks for complete thoughts and distinct highlights. Scores of 70 or more are recommended. Scores from 55 to 69 are marked Maybe."
                      : "Basic mode splits on sentences and pauses without AI scoring. Include at least three thoughts."}
                  </p>
                </fieldset>
                {retryCloud && !youtube && file && !transcript.trim() && (
                  <div className="card mt-4">
                    <b>Try cloud transcription</b>
                    <p className="muted my-2">
                      This sends 90-second sections of audio to the studio
                      server and its speech provider. Your video stays on this
                      device.
                    </p>
                    <button
                      type="button"
                      className="btn"
                      disabled={busy}
                      onClick={() => {
                        setCloud(true);
                        analyze(true);
                      }}
                    >
                      Transcribe audio in the cloud and retry
                    </button>
                  </div>
                )}
                <div className="actions">
                  <span className="row muted">
                    {project && (
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          if (file !== linkedFile) {
                            attach(linkedFile);
                            cache.current = null;
                          }
                          update({ ...project, profile });
                          go(1);
                        }}
                      >
                        Return to moments
                      </button>
                    )}
                    <ShieldCheck size={18} color="#0b57d0" />
                    Local video processing
                  </span>
                  <button
                    className="btn primary"
                    disabled={busy || (!youtube && !!file && !duration)}
                  >
                    <Sparkles />
                    Find peak moments
                    <ArrowRight />
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="actions">
                  <h2>
                    {
                      [
                        "",
                        "Choose peak moments",
                        "Viral Reel Studio",
                        "Export hub",
                      ][step]
                    }
                  </h2>
                  <button
                    className="btn"
                    disabled={busy || clips.some((c) => !c.hookText.trim())}
                    onClick={save}
                  >
                    <Save />
                    {dirty ? "Save project" : "Saved"}
                  </button>
                </div>
                {step >= 1 && (
                  <div className="actions">
                    <span className="muted">
                      {file?.name ||
                        "Choose the original video for local MP4 export. Your clip selections will stay in place."}
                    </span>
                    <label className="btn !mt-0 cursor-pointer">
                      <Upload />
                      Choose video
                      <input
                        className="sr-only"
                        disabled={busy}
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          choose(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                )}
                {file &&
                  duration > 0 &&
                  clips.some((c) => c.endTime > duration + 0.05) && (
                    <p className="notice">
                      Some cuts extend beyond this file. Check that you selected
                      the full recording.
                    </p>
                  )}
                {step === 1 && (
                  <>
                    <p className="muted">{mode}</p>
                    <div className="actions">
                      <b>
                        {selected.length} of {clips.length} selected
                      </b>
                      <button
                        className="link"
                        onClick={() =>
                          change(
                            clips.map((c) => ({
                              ...c,
                              selected: selected.length !== clips.length,
                            })),
                          )
                        }
                      >
                        {selected.length === clips.length
                          ? "Clear selection"
                          : "Select all"}
                      </button>
                    </div>
                    {clips.map((c, i) => (
                      <Moment
                        key={i}
                        clip={c}
                        words={project!.words}
                        number={i + 1}
                        source={project!.source}
                        video={video}
                        toggle={() =>
                          change(
                            clips.map((x) =>
                              x === c ? { ...x, selected: !x.selected } : x,
                            ),
                          )
                        }
                      />
                    ))}
                    <div className="actions">
                      <button onClick={() => go(0)}>
                        <ArrowLeft />
                        Setup
                      </button>
                      <button
                        className="btn primary"
                        disabled={!selected.length}
                        onClick={() => {
                          edit(0);
                          go(2);
                        }}
                      >
                        Edit{" "}
                        {selected.length > 1
                          ? selected.length + " clips"
                          : "clip"}
                        <ArrowRight />
                      </button>
                    </div>
                  </>
                )}
                {step === 2 && selected[current] && (
                  <>
                    <div className="tabs flex-wrap">
                      {selected.map((_, i) => (
                        <button
                          key={i}
                          className={current === i ? "active" : ""}
                          onClick={() => edit(i)}
                        >
                          Clip {i + 1}
                        </button>
                      ))}
                    </div>
                    {!video && (
                      <YouTubePreview
                        source={project!.source}
                        clip={selected[current]}
                      />
                    )}
                    <Editor
                      key={current}
                      c={selected[current]}
                      change={(v) =>
                        change(
                          clips.map((c) => (c === selected[current] ? v : c)),
                        )
                      }
                      url={video}
                      duration={duration}
                      words={project!.words}
                      covers={covers.current}
                    />
                    <div className="actions">
                      <button onClick={() => go(1)}>
                        <ArrowLeft />
                        Moments
                      </button>
                      <button
                        className="btn primary"
                        disabled={
                          !selected.length ||
                          selected.some((c) => !c.hookText.trim())
                        }
                        onClick={() => go(3)}
                      >
                        Review queue
                        <ArrowRight />
                      </button>
                    </div>
                  </>
                )}
                {step === 3 && (
                  <section className="card">
                    <h3>Render queue · {selected.length} clips</h3>
                    <p className="muted">
                      Clips render one at a time. Keep this tab open.
                    </p>
                    {selected.map((c, i) => (
                      <div key={i} className="border-t mt-4 pt-4">
                        <strong>
                          {i + 1}. {c.topic}
                        </strong>
                        {outputs[i] && <Rendered blob={outputs[i].files.mp4} />}
                        <div className="row mt-2 flex-wrap">
                          {outputs[i] &&
                            Object.entries(outputs[i].files).map(
                              ([ext, blob]) => (
                                <button
                                  className="btn"
                                  key={ext}
                                  onClick={() =>
                                    download(blob, outputs[i].name + "." + ext)
                                  }
                                >
                                  <Download />
                                  {ext.toUpperCase()}
                                </button>
                              ),
                            )}
                        </div>
                      </div>
                    ))}
                    {invalid && file && (
                      <p className="notice">
                        {overlap
                          ? "Selected clips overlap. Trim the boundaries or remove a clip."
                          : "Check hook text and ensure all cuts fit the video duration."}
                      </p>
                    )}
                    <div className="actions">
                      <button disabled={busy} onClick={() => go(2)}>
                        <ArrowLeft />
                        Editor
                      </button>
                      {outputs.length === selected.length ? (
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() =>
                            run("Packaging ZIP…", async () => {
                              const Zip = (await import("jszip")).default;
                              const zip = new Zip();
                              outputs.forEach((o) =>
                                Object.entries(o.files).forEach(([ext, b]) =>
                                  zip.file(o.name + "." + ext, b),
                                ),
                              );
                              download(
                                await zip.generateAsync({ type: "blob" }),
                                "holyword.zip",
                              );
                            })
                          }
                        >
                          <Download />
                          Download all (.ZIP)
                        </button>
                      ) : (
                        <button
                          className="btn primary"
                          disabled={
                            !selected.length ||
                            !file ||
                            !duration ||
                            invalid ||
                            busy
                          }
                          onClick={() =>
                            run("Rendering…", () =>
                              render(
                                file!,
                                project!.words,
                                selected,
                                covers.current,
                              ),
                            )
                          }
                        >
                          Render clips
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </>
            )}
            <AdBanner />
          </>
        )}
        {(message || pending || progress) && (
          <div
            role="status"
            className="notice row flex-wrap justify-between sticky bottom-4"
          >
            <span className="flex-1 min-w-44">
              {progress || pending || message}
            </span>
            {!busy && step === 0 && youtube && !library && (
              <label className="btn cursor-pointer !mt-0">
                {upload}Choose recording
              </label>
            )}
            {!busy && (
              <button aria-label="Dismiss" onClick={() => notify("")}>
                <X />
              </button>
            )}
          </div>
        )}
        <footer>Holy Word · Gospel Shorts Studio</footer>
      </main>
    </>
  );
}
