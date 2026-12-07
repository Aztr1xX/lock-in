// Cameras only the web view can see (NVIDIA Broadcast and other DirectShow cameras).
//
// The app reads cameras natively with Media Foundation, which never lists DirectShow cameras.
// Chromium lists them, so for those the app asks this page to open the camera and pass frames to
// the detector (capture/src/page.rs). Everything else about the camera check stays the same.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

/** Frames a second sent to the detector: enough for its checks and the preview. */
const FPS = 6;
const WIDTH = 640;
export const PAGE_PREFIX = "page:";

declare class MediaStreamTrackProcessor<T> {
  constructor(init: { track: MediaStreamTrack });
  readable: ReadableStream<T>;
}

let stream: MediaStream | null = null;
let worker: Worker | null = null;
let opening = 0;

function close() {
  opening++;
  worker?.terminate();
  worker = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

async function open(deviceId: string) {
  close();
  const me = ++opening;
  try {
    if (typeof MediaStreamTrackProcessor === "undefined") throw new Error("this version of WebView2 can't hand over camera frames");
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15 } },
    });
    if (me !== opening) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    const track = s.getVideoTracks()[0];
    track.addEventListener("ended", () => { if (me === opening) invoke("camera_page_failed", { message: "The camera was unplugged or taken by another app" }).catch(() => {}); });
    const proc = new MediaStreamTrackProcessor<VideoFrame>({ track });
    const w = new Worker(new URL("./pagecam.worker.ts", import.meta.url), { type: "module" });
    worker = w;
    w.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      invoke("camera_page_frame", new Uint8Array(e.data)).catch(() => {}).finally(() => w.postMessage("next"));
    };
    w.postMessage({ readable: proc.readable, fps: FPS, width: WIDTH }, [proc.readable as unknown as Transferable]);
  } catch (e) {
    if (me !== opening) return;
    const msg = e instanceof DOMException && e.name === "NotReadableError" ? "The camera is in use by another app" : e instanceof Error ? e.message : String(e);
    invoke("camera_page_failed", { message: msg }).catch(() => {});
    close();
  }
}

/** Starts listening for the app's requests. Call once, in the Windows app only. */
export function initPageCamera() {
  listen<{ id: string | null }>("page-camera", (e) => (e.payload.id ? open(e.payload.id) : close()));
}

/** "Integrated Camera (04f2:b6dd)" and "Integrated Camera" are the same camera. */
const clean = (label: string) => label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim();
const same = (a: string, b: string) => clean(a).toLowerCase() === clean(b).toLowerCase();

/**
 * Cameras the web view lists that the native list doesn't have. Names only show once the page has
 * camera permission (granted up front by the app), so unnamed ones are left out rather than
 * opening a camera to find out what it is.
 */
export async function pageOnlyCameras(nativeNames: string[]): Promise<{ name: string; id: string }[]> {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all
      .filter((d) => d.kind === "videoinput" && d.label && d.deviceId && !nativeNames.some((n) => same(n, d.label)))
      .map((d) => ({ name: clean(d.label), id: PAGE_PREFIX + d.deviceId }));
  } catch {
    return [];
  }
}
