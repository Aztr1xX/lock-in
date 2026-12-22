// Turns camera frames from the web view into small RGB pictures for the detector (see pagecam.ts).
// Runs off the page's main thread. Sends at most `fps` pictures a second, `width` pixels wide.
/// <reference lib="webworker" />

let waiting = false; // a picture is on its way to the app

type Start = { readable: ReadableStream<VideoFrame>; fps: number; width: number };

self.onmessage = async (e: MessageEvent<Start | "next">) => {
  if (e.data === "next") { waiting = false; return; }
  const { readable, fps, width } = e.data;
  const reader = readable.getReader();
  const gap = 1000 / fps;
  let last = 0;
  let canvas: OffscreenCanvas | null = null;
  let ctx: OffscreenCanvasRenderingContext2D | null = null;
  for (;;) {
    let r: ReadableStreamReadResult<VideoFrame>;
    try { r = await reader.read(); } catch { break; }
    if (r.done) break;
    const frame = r.value;
    const now = performance.now();
    // skip frames while the last picture is still on its way, or until the next one is due
    if (waiting || now - last < gap || !frame.displayWidth) { frame.close(); continue; }
    last = now;
    const w = width;
    const h = Math.max(2, Math.round((width * frame.displayHeight) / frame.displayWidth / 2) * 2);
    if (!canvas || canvas.height !== h) {
      canvas = new OffscreenCanvas(w, h);
      ctx = canvas.getContext("2d", { willReadFrequently: true });
    }
    if (!ctx) { frame.close(); break; }
    ctx.drawImage(frame, 0, 0, w, h);
    frame.close();
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(8 + w * h * 3);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, w, true);
    dv.setUint32(4, h, true);
    for (let i = 0, j = 8; i < rgba.length; i += 4) {
      out[j++] = rgba[i];
      out[j++] = rgba[i + 1];
      out[j++] = rgba[i + 2];
    }
    waiting = true;
    (self as unknown as Worker).postMessage(out.buffer, [out.buffer]);
  }
};
