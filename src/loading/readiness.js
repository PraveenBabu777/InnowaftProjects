/* Critical-asset readiness registry.
 *
 * The existing loaders (background texture, EXPERIENCE wordmark, hero text layers,
 * fonts) report into this registry where they ALREADY finish loading — there is no
 * second loader. The preloader reads the weighted progress and reveals the site once
 * every critical task is done.
 *
 * Weights are in KB of real content, so the percentage = content loaded / content needed.
 *   const task = trackCritical("background", 2048); // estimated KB until the real size is known
 *   task.setWeight(kb);  // real size from the server response (Content-Length)
 *   task.progress(0.4);  // bytes received so far (0..1)
 *   task.done();         // ready (also call on failure — never block the reveal)
 *   task.cancel();       // component unmounted before finishing
 */
const tasks = new Map();
const listeners = new Set();
let seq = 0;
let revealed = false;
let resolveRevealed;
const revealedPromise = new Promise((r) => (resolveRevealed = r));

const notify = () => listeners.forEach((fn) => fn());

export function trackCritical(name, weight = 1) {
  const id = `${name}#${++seq}`;
  const t = { name, weight, p: 0 };
  if (!revealed) tasks.set(id, t);
  notify();
  return {
    setWeight(w) {
      if (w > 0) t.weight = w;
      notify();
    },
    progress(f) {
      t.p = Math.max(t.p, Math.min(1, f));
      notify();
    },
    done() {
      t.p = 1;
      notify();
    },
    cancel() {
      tasks.delete(id);
      notify();
    },
  };
}

/** Weighted progress of all critical tasks, 0..1. */
export function criticalProgress() {
  let w = 0, d = 0;
  tasks.forEach((t) => {
    w += t.weight;
    d += t.weight * t.p;
  });
  return w ? d / w : 0;
}

export const allCriticalDone = () => [...tasks.values()].every((t) => t.p >= 1);

/* What the first screen needs before the site may open (fonts, React app, background
 * texture, hero text). Everything else (project images, music, sounds, narration) keeps
 * downloading in the background after the loading screen. */
const ESSENTIAL = new Set(["fonts", "app", "background", "hero-text"]);
export const essentialsDone = () => [...tasks.values()].every((t) => !ESSENTIAL.has(t.name) || t.p >= 1);
export const onReadinessChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

/** True until the preloader starts revealing the website. */
export const isLoading = () => !revealed;
/** Resolves when the website starts being revealed (hero animations / interaction may begin). */
export const whenRevealed = () => revealedPromise;

export function markRevealed() {
  if (revealed) return;
  revealed = true;
  tasks.clear();
  resolveRevealed();
}

/**
 * Download a file with real byte progress. Reports its real size (KB) as soon as the
 * response headers arrive. Resolves to an object URL of the bytes (so the file is never
 * downloaded twice), or null if streaming is unavailable (caller falls back to the URL).
 */
export async function fetchWithProgress(src, { onProgress, onSize } = {}) {
  try {
    const res = await fetch(src);
    if (!res.ok || !res.body) throw new Error("no stream");
    const total = +res.headers.get("content-length") || 0;
    if (total) onSize?.(total / 1024);
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (total) onProgress?.(Math.min(0.95, got / total)); // last 5% = decode / GPU upload
    }
    return URL.createObjectURL(new Blob(chunks, { type: res.headers.get("content-type") || "" }));
  } catch {
    return null; // fetch unavailable (e.g. file://) → normal load
  }
}

/** Load + decode an image with real byte progress (see fetchWithProgress). */
export async function loadImageWithProgress(src, onProgress, onSize) {
  const blobUrl = await fetchWithProgress(src, { onProgress, onSize });
  const url = blobUrl || src, revoke = blobUrl;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } finally {
    if (revoke) setTimeout(() => URL.revokeObjectURL(revoke), 0);
  }
  return img;
}

/* ---- whole-site download cache --------------------------------------------------
 * Every file the site uses is downloaded once, during the loading screen, and kept as an
 * object URL. The rest of the site asks for cachedUrl(src), so nothing is downloaded
 * again (or late) after the site opens. Each file is a critical task weighted by its
 * real size, so the loading percentage = bytes downloaded / bytes of the whole site. */
const assetUrls = new Map(); // src -> object URL of the downloaded bytes
const assetJobs = new Map(); // src -> Promise<url>
const keepDecoded = new Set(); // decoded images stay referenced so they paint instantly

/** The downloaded copy of a file if it has been preloaded, else the original URL. */
export const cachedUrl = (src) => assetUrls.get(src) || src;

/** Download a file once (memoised), counted in the loading percentage by its real size.
 *  decode: images are decoded too before the task completes. Resolves to the usable URL. */
export function preloadAsset(src, { name = "asset", kb = 100, decode = false } = {}) {
  if (assetJobs.has(src)) return assetJobs.get(src);
  const task = trackCritical(name, kb);
  const job = fetchWithProgress(src, { onProgress: (f) => task.progress(f), onSize: (k) => task.setWeight(k) })
    .then(async (blobUrl) => {
      if (blobUrl) assetUrls.set(src, blobUrl);
      const url = blobUrl || src;
      if (decode) {
        const img = new Image();
        img.src = url;
        await img.decode().then(() => keepDecoded.add(img), () => {});
      }
      return url;
    })
    .catch(() => src)
    .finally(() => task.done()); // also on failure: never block the reveal
  assetJobs.set(src, job);
  return job;
}
