/**
 * Records the studio's stage, straight from this browser tab.
 *
 * Chrome and Edge can record just one element of the page (Element Capture), so the
 * prompter, buttons and anything floating over the stage stay out of the video. Where
 * that isn't there, it crops the tab to the stage instead (Region Capture), and failing
 * that it records the whole tab. Your microphone, and the app's own sounds, go in too.
 */

export type Take = { url: string; name: string; bytes: number; secs: number };
export type Fit = "element" | "region" | "tab";

type CaptureTrack = MediaStreamTrack & {
  restrictTo?: (t: unknown) => Promise<void>;
  cropTo?: (t: unknown) => Promise<void>;
};
type TargetCtor = { fromElement: (el: Element) => Promise<unknown> };

const TYPES = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export const canRecord = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";
/** true where the prompter can float over the stage and still stay out of the video */
export const canKeepOut = () => typeof window !== "undefined" && "RestrictionTarget" in window;

export class Recorder {
  private screen: MediaStream | null = null;
  private mic: MediaStream | null = null;
  private audio: AudioContext | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private started = 0;
  private pausedAt = 0;
  private pausedFor = 0;
  private type = "";
  fit: Fit = "tab";
  private stopped: Promise<void> = Promise.resolve();
  /** the person stopped sharing from the browser's own bar */
  onEnded: (() => void) | null = null;
  /** the recording broke (out of memory, the encoder gave up): stop, and keep what there is */
  onError: (() => void) | null = null;

  /** Ask for the tab (and the mic), and narrow the picture to the stage. */
  async arm(stage: HTMLElement, o: { mic: boolean; tabSound: boolean }) {
    // 30 a second: the reef, three frames and the encoder share one computer's time
    this.screen = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser", frameRate: { ideal: 30, max: 30 } },
      audio: o.tabSound ? { suppressLocalAudioPlayback: false } : false,
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      surfaceSwitching: "exclude",
      monitorTypeSurfaces: "exclude",
    } as DisplayMediaStreamOptions);
    const [track] = this.screen.getVideoTracks() as CaptureTrack[];
    // the stage moves (the camera, the fish): keep it smooth rather than pin-sharp
    track.contentHint = "motion";
    track.addEventListener("ended", () => this.onEnded?.());

    const w = window as unknown as { RestrictionTarget?: TargetCtor; CropTarget?: TargetCtor };
    this.fit = "tab";
    try {
      if (w.RestrictionTarget && track.restrictTo) {
        await track.restrictTo(await w.RestrictionTarget.fromElement(stage));
        this.fit = "element";
      }
    } catch {
      // another tab was picked, or the stage can't be captured on its own
    }
    if (this.fit === "tab") {
      try {
        if (w.CropTarget && track.cropTo) {
          await track.cropTo(await w.CropTarget.fromElement(stage));
          this.fit = "region";
        }
      } catch {
        // record the whole tab
      }
    }

    if (o.mic) {
      try {
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch {
        this.mic = null;
      }
    }
  }

  get micOn() {
    return !!this.mic;
  }

  /** Start recording (after the countdown). */
  start() {
    if (!this.screen) throw new Error("Not armed");
    const tracks: MediaStreamTrack[] = [...this.screen.getVideoTracks()];
    const sounds = [this.mic, this.screen].filter((s): s is MediaStream => !!s && s.getAudioTracks().length > 0);
    if (sounds.length === 1) tracks.push(sounds[0].getAudioTracks()[0]);
    else if (sounds.length > 1) {
      // mix the voice and the tab's sounds into one track
      this.audio = new AudioContext();
      const out = this.audio.createMediaStreamDestination();
      for (const s of sounds) this.audio.createMediaStreamSource(s).connect(out);
      tracks.push(out.stream.getAudioTracks()[0]);
    }
    this.type = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const rec = new MediaRecorder(new MediaStream(tracks), {
      mimeType: this.type || undefined,
      videoBitsPerSecond: 8_000_000,
      audioBitsPerSecond: 160_000,
    });
    this.rec = rec;
    this.chunks = [];
    rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.stopped = new Promise((done) => rec.addEventListener("stop", () => done(), { once: true }));
    rec.onerror = () => this.onError?.();
    rec.start(1000);
    this.started = performance.now();
    this.pausedFor = 0;
  }

  get state() {
    return this.rec?.state ?? "inactive";
  }

  /** seconds recorded so far, not counting pauses */
  get secs() {
    if (!this.started) return 0;
    const now = this.rec?.state === "paused" ? this.pausedAt : performance.now();
    return Math.max(0, (now - this.started - this.pausedFor) / 1000);
  }

  pause() {
    if (this.rec?.state !== "recording") return;
    this.rec.pause();
    this.pausedAt = performance.now();
  }

  resume() {
    if (this.rec?.state !== "paused") return;
    this.pausedFor += performance.now() - this.pausedAt;
    this.rec.resume();
  }

  /** Stop, and hand back the take (null if nothing was recorded). */
  async stop(n: number): Promise<Take | null> {
    const rec = this.rec;
    const secs = this.secs;
    let take: Take | null = null;
    if (rec) {
      if (rec.state !== "inactive") rec.stop();
      // the last piece arrives just before "stop" (after an error, the recorder may have
      // stopped already); don't wait for ever on one that never comes
      await Promise.race([this.stopped, new Promise((done) => setTimeout(done, 2000))]);
    }
    if (this.chunks.length) {
      const type = (this.type || this.chunks[0].type || "video/webm").split(";")[0];
      const blob = new Blob(this.chunks, { type });
      const ext = type.includes("mp4") ? "mp4" : "webm";
      take = { url: URL.createObjectURL(blob), name: `tidekeeper-take-${n}.${ext}`, bytes: blob.size, secs };
    }
    this.release();
    return take;
  }

  /** Let go of the tab, the mic and the mixer. */
  release() {
    this.screen?.getTracks().forEach((t) => t.stop());
    this.mic?.getTracks().forEach((t) => t.stop());
    void this.audio?.close().catch(() => {});
    this.screen = this.mic = null;
    this.audio = null;
    this.rec = null;
    this.chunks = [];
    this.started = 0;
  }
}

export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
