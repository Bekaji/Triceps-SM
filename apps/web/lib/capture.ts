/**
 * Camera and microphone in the browser. The browser asks the user the first
 * time getUserMedia is called, and only on HTTPS (or localhost).
 */

export type CaptureKind = "video" | "voice";

export class CaptureError extends Error {
  constructor(
    readonly reason: "unsupported" | "insecure" | "denied" | "no-device" | "in-use",
    message: string,
  ) {
    super(message);
  }
}

export async function openCapture(kind: CaptureKind): Promise<MediaStream> {
  if (!window.isSecureContext) throw new CaptureError("insecure", "Recording needs a secure (https) page.");
  if (!navigator.mediaDevices?.getUserMedia) throw new CaptureError("unsupported", "This browser can't record.");
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: kind === "video" ? { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1920 } } : false,
    });
  } catch (err) {
    const name = (err as DOMException).name;
    if (name === "NotAllowedError") throw new CaptureError("denied", "Allow camera and microphone in your browser's site settings, then try again.");
    if (name === "NotFoundError") throw new CaptureError("no-device", "No camera or microphone was found.");
    if (name === "NotReadableError") throw new CaptureError("in-use", "Another app is using your camera or microphone.");
    throw err;
  }
}

/** Record until stop() is called, or until maxSeconds (Triceps videos stay under 60s). */
export function record(stream: MediaStream, maxSeconds = 59) {
  const type = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType }));
    };
  });
  recorder.start(1000);
  const timer = setTimeout(() => recorder.state !== "inactive" && recorder.stop(), maxSeconds * 1000);
  return {
    stop: () => {
      clearTimeout(timer);
      if (recorder.state !== "inactive") recorder.stop();
      return done;
    },
    done,
  };
}
