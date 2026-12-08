// Round time-lapses (camera plan, "Time-lapse").
//
// The app's core keeps a small picture every 2 focused seconds during a round, in memory only.
// When the round ends, this file turns them into a short MP4 right here in the window (WebCodecs,
// so nothing is uploaded), draws the round on top (focused-time clock, round bar with phone
// ticks, "Paused" chips where the clock stopped, an end card), and hands the video back to the
// core, which saves it encrypted for your Windows account only.

import { invoke } from "@tauri-apps/api/core";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type { RoundSummary } from "./live";

export const FPS = 30;
/** The end card's length, on top of the time-lapse itself. */
const END_SECS = 2;
/** A gap in session time this much longer than the gap in focused time is a cut (you'd left or paused). */
const CUT_SECS = 30;

export interface Waiting {
  width: number;
  height: number;
  pictures: { focused: number; at: number }[];
  skipped_people: number;
}

/** What's remembered next to a saved video. */
export interface Info {
  planned_secs: number;
  focused_secs: number;
  ended: string;
  pickups: number;
  video_secs: number;
}

export interface Saved {
  id: string;
  /** Unix ms. */
  saved: number;
  kept: boolean;
  info: Info;
  bytes: number;
}

export const KEEP_DAYS = 30;

/**
 * Time-lapse smoothness: camera frames a second blended into each picture. Light uses only the
 * frames the camera check looks at anyway; the others take extra frames between checks (about
 * 2 ms of work each, so Extra smooth costs roughly 5% of one core).
 */
export const SMOOTHNESS = [
  { fps: 2, name: "Light", note: "no extra work" },
  { fps: 10, name: "Smooth", note: "about 2% of one core" },
  { fps: 30, name: "Extra smooth", note: "every camera frame, about 5% of one core" },
] as const;

/**
 * A suggestion from how many processor threads this PC has (and its memory, where Windows says).
 * Both are things any web page can read; nothing about your PC leaves it.
 */
export function suggestedSmoothness(): { fps: number; why: string } {
  const cores = navigator.hardwareConcurrency || 0;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const why = `${cores || "unknown"} processor threads${mem ? `, ${mem >= 8 ? "8+" : mem} GB memory` : ""}`;
  if (cores >= 8 && (mem === undefined || mem >= 8)) return { fps: 30, why };
  if (cores >= 4) return { fps: 10, why };
  return { fps: 2, why };
}

/** 10 s x (focused minutes / 25) ^ 0.4, at most 30 s. The same sum as the core's. */
export const videoSecs = (focused: number) => (focused <= 0 ? 0 : Math.min(30, 10 * Math.pow(focused / 60 / 25, 0.4)));

export const waiting = () => invoke<Waiting | null>("timelapse_meta");
export const discard = () => invoke("timelapse_discard").catch(() => {});
export const listSaved = () => invoke<Saved[]>("timelapse_list");
export const keep = (id: string, on: boolean) => invoke("timelapse_keep", { id, keep: on });
export const remove = (id: string) => invoke("timelapse_delete", { id });

/** The saved video as a blob URL for the player. Revoke it when done. */
export async function openVideo(id: string): Promise<string> {
  const bytes = await invoke<ArrayBuffer>("timelapse_open", { id });
  return URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
}

/** Days left before an unkept video deletes itself. */
export const daysLeft = (s: Saved) => Math.max(0, Math.ceil(KEEP_DAYS - (Date.now() - s.saved) / 86_400_000));

const clock = (secs: number) => {
  const s = Math.floor(secs);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
const minutes = (secs: number) => {
  const m = Math.round(secs / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
};

/** The first encoder setting this PC supports: H.264 first, as every player opens it. */
async function pickCodec(width: number, height: number) {
  const tries: { codec: string; mux: "avc" | "vp9" | "av1" }[] = [
    { codec: "avc1.42E01F", mux: "avc" },
    { codec: "avc1.4D401F", mux: "avc" },
    { codec: "avc1.640028", mux: "avc" },
    { codec: "vp09.00.31.08", mux: "vp9" },
    { codec: "av01.0.05M.08", mux: "av1" },
  ];
  for (const t of tries) {
    const config: VideoEncoderConfig = { codec: t.codec, width, height, bitrate: 3_000_000, framerate: FPS };
    if (t.mux === "avc") config.avc = { format: "avc" };
    try {
      const r = await VideoEncoder.isConfigSupported(config);
      if (r.supported) return { config, mux: t.mux };
    } catch {
      /* try the next one */
    }
  }
  throw new Error("This PC can't make videos in the window (no video encoder found).");
}

/**
 * Where frame `i` of the video's `frames` falls among the `n` pictures: spread evenly over the
 * focused time, so a round with a break in it still plays at one steady speed. Between two
 * pictures (a round ended early has fewer pictures than frames) the video fades from one to the
 * next instead of holding and jumping.
 */
function placeFor(i: number, frames: number, n: number) {
  const x = frames <= 1 ? n - 1 : (i * (n - 1)) / (frames - 1);
  const a = Math.min(n - 1, Math.floor(x + 1e-6));
  return { a, b: Math.min(n - 1, a + 1), mix: Math.max(0, Math.min(1, x - a)) };
}

/** Where the clock stopped between two pictures, and for how long. */
function cuts(w: Waiting) {
  const out: { index: number; secs: number }[] = [];
  for (let i = 1; i < w.pictures.length; i++) {
    const a = w.pictures[i - 1];
    const b = w.pictures[i];
    const lost = b.at - a.at - (b.focused - a.focused);
    if (lost >= CUT_SECS) out.push({ index: i, secs: lost });
  }
  return out;
}

/** Fetches pictures from the core in batches and decodes them as needed. */
class Pictures {
  private batch: ImageBitmap[] = [];
  private start = -1;
  constructor(private n: number) {}
  async get(i: number): Promise<ImageBitmap> {
    if (i < this.start || i >= this.start + this.batch.length) {
      this.batch.forEach((b) => b.close());
      const b64 = await invoke<string[]>("timelapse_pictures", { start: i, count: 60 });
      this.batch = await Promise.all(
        b64.map((s) => {
          const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
          return createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
        }),
      );
      this.start = i;
      if (!this.batch.length) throw new Error(`Picture ${i} of ${this.n} is missing.`);
    }
    return this.batch[i - this.start];
  }
  close() {
    this.batch.forEach((b) => b.close());
  }
}

function pill(g: OffscreenCanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: "left" | "right" | "center") {
  g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const w = g.measureText(text).width + size * 1.1;
  const h = size * 1.7;
  const left = align === "left" ? x : align === "right" ? x - w : x - w / 2;
  g.fillStyle = "rgba(27, 33, 26, 0.62)";
  g.beginPath();
  g.roundRect(left, y, w, h, h / 2);
  g.fill();
  g.fillStyle = "#f3ead8";
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.fillText(text, left + w / 2, y + h / 2 + 1);
}

/**
 * Makes the round's video from the pictures waiting in the core. `onProgress` gets 0 to 1.
 * Returns the MP4 bytes and how long it plays.
 */
export async function makeVideo(round: RoundSummary, onProgress: (p: number) => void): Promise<{ mp4: Uint8Array; secs: number; waiting: Waiting }> {
  const w = await waiting();
  if (!w || !w.pictures.length) throw new Error("No time-lapse pictures were taken this round.");
  const n = w.pictures.length;
  const width = w.width & ~1;
  const height = w.height & ~1;
  // Never more frames than pictures x 4, so a very short round doesn't crawl.
  const frames = Math.max(1, Math.min(Math.round(videoSecs(round.focused_secs) * FPS), n * 4));
  const endFrames = END_SECS * FPS;
  const total = frames + endFrames;
  const { config, mux } = await pickCodec(width, height);

  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: mux, width, height, frameRate: FPS }, fastStart: "in-memory" });
  let failed: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (failed = e),
  });
  encoder.configure(config);

  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext("2d")!;
  const pics = new Pictures(n);
  const breaks = cuts(w);
  const focusedTotal = round.focused_secs || w.pictures[n - 1].focused || 1;
  const u = Math.max(12, Math.round(height / 26)); // overlay size unit
  const pad = Math.round(u * 0.9);
  let last: ImageBitmap | null = null;

  const drawPicture = (img: ImageBitmap, alpha = 1) => {
    // Mirrored, like the preview: it looks the way you see yourself.
    g.save();
    g.globalAlpha = alpha;
    g.translate(width, 0);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0, width, height);
    g.restore();
  };

  try {
    for (let i = 0; i < total; i++) {
      if (failed) throw failed;
      if (i < frames) {
        const { a, b, mix } = placeFor(i, frames, n);
        const img = await pics.get(a);
        drawPicture(img);
        if (mix > 0.01 && b !== a) drawPicture(await pics.get(b), mix);
        const pa = w.pictures[a];
        const p = { focused: pa.focused + (w.pictures[b].focused - pa.focused) * mix };

        // Round bar along the bottom, with a tick where each phone pickup happened.
        const barY = height - Math.round(u * 0.45);
        const barH = Math.max(4, Math.round(u * 0.3));
        g.fillStyle = "rgba(27, 33, 26, 0.55)";
        g.fillRect(0, barY, width, barH);
        g.fillStyle = "#9cbb7a";
        g.fillRect(0, barY, (width * p.focused) / focusedTotal, barH);
        g.fillStyle = "#e18396";
        for (const pk of round.pickups) {
          const x = (width * pk.focused_at) / focusedTotal;
          g.fillRect(Math.round(x) - 2, barY - barH, 4, barH * 2);
        }

        // Focused time so far, bottom right.
        pill(g, clock(p.focused), width - pad, barY - pad - u * 1.7, u, "right");

        // "Paused 6 min" for a second where the clock stopped.
        const cut = breaks.find((c) => {
          const at = Math.round(((c.index - 1) * (frames - 1)) / Math.max(1, n - 1));
          return i >= at && i < at + FPS;
        });
        if (cut) pill(g, `Paused ${minutes(cut.secs)}`, width / 2, pad, u * 1.05, "center");
        last = img;
      } else {
        // End card: the last picture, dimmed, with the round's result.
        if (last) drawPicture(last);
        g.fillStyle = "rgba(27, 33, 26, 0.72)";
        g.fillRect(0, 0, width, height);
        g.fillStyle = "#f3ead8";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `600 ${u * 3}px "Segoe UI", system-ui, sans-serif`;
        g.fillText(`${minutes(round.focused_secs)} focused`, width / 2, height / 2 - u * 0.8);
        g.font = `400 ${u * 1.1}px "Segoe UI", system-ui, sans-serif`;
        g.fillStyle = "#cfc6b0";
        const date = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
        const sub = round.pickups.length ? `${date}, phone picked up ${round.pickups.length}x` : `${date}, phone stayed down`;
        g.fillText(sub, width / 2, height / 2 + u * 1.6);
        g.font = `600 ${u * 0.9}px "Segoe UI", system-ui, sans-serif`;
        g.fillStyle = "#9cbb7a";
        g.fillText("Study Shrub", width / 2, height - pad * 2);
      }
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      // Let the encoder keep up, and the window stay responsive.
      while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
      if (i % 10 === 0) onProgress(i / total);
    }
    await encoder.flush();
    if (failed) throw failed;
  } finally {
    pics.close();
    if (encoder.state !== "closed") encoder.close();
  }
  muxer.finalize();
  onProgress(1);
  return { mp4: new Uint8Array(muxer.target.buffer), secs: total / FPS, waiting: w };
}

/** Saves the video, encrypted, on this PC. Throws the pictures away once it's saved. */
export async function save(mp4: Uint8Array, info: Info): Promise<Saved> {
  const json = new TextEncoder().encode(JSON.stringify(info));
  const body = new Uint8Array(4 + json.length + mp4.length);
  new DataView(body.buffer).setUint32(0, json.length, true);
  body.set(json, 4);
  body.set(mp4, 4 + json.length);
  return invoke<Saved>("timelapse_save", body);
}

/** "Save video": the only way a time-lapse leaves the app. Goes to your Downloads folder. */
export function download(url: string, s: Saved) {
  const a = document.createElement("a");
  a.href = url;
  const d = new Date(s.saved);
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
  a.download = `Study Shrub time-lapse ${stamp}.mp4`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
