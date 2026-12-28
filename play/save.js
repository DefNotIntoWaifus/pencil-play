// Saving what is on the page: a picture, or a video.
const TYPES = [
  ['video/mp4', 'mp4'],
  ['video/webm;codecs=vp9', 'webm'],
  ['video/webm', 'webm'],
];
const LONGEST = 5 * 60; // seconds; the video is kept in memory until it is saved

export const videoType = Recorder => TYPES.find(([type]) => Recorder?.isTypeSupported?.(type)) ?? null;
export const fileName = (end, now = new Date()) => {
  const two = n => String(n).padStart(2, '0');
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()],
    time = [now.getHours(), now.getMinutes(), now.getSeconds()];
  return `pencil-play-${day.map(two).join('-')}-${time.map(two).join('')}.${end}`;
};

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export function savePicture(canvas, say) {
  canvas.toBlob(
    blob => (blob ? (download(blob, fileName('png')), say('Picture saved.')) : say('The picture could not be saved.')),
    'image/png',
  );
}

/** Starts and stops a video. show(text or null) is told what the button should say. */
export class VideoSaver {
  constructor(canvas, say, show) {
    this.canvas = canvas;
    this.say = say;
    this.show = show;
    this.recorder = null;
  }

  toggle() {
    if (this.recorder) this.stop();
    else this.start();
  }

  start() {
    const type = videoType(globalThis.MediaRecorder);
    if (!type || !this.canvas.captureStream)
      return this.say('This browser cannot record video. Try Chrome, Edge or Firefox.');
    const parts = [],
      stream = this.canvas.captureStream(30),
      began = Date.now();
    let failed = false;
    try {
      this.recorder = new MediaRecorder(stream, { mimeType: type[0], videoBitsPerSecond: 8e6 });
      this.recorder.ondataavailable = e => {
        if (e.data.size) parts.push(e.data);
      };
      this.recorder.onerror = () => {
        failed = true;
        this.stop();
      };
      this.recorder.onstop = () => {
        clearInterval(this.clock);
        this.show(null);
        this.recorder = null;
        stream.getTracks().forEach(t => t.stop());
        if (!parts.length) return this.say('The video could not be saved.');
        download(new Blob(parts, { type: type[0] }), fileName(type[1]));
        this.say(failed ? 'Recording stopped early. The first part is saved.' : 'Video saved.');
      };
      this.recorder.start(1000);
    } catch {
      this.recorder = null;
      stream.getTracks().forEach(t => t.stop());
      return this.say('This browser could not start the video.');
    }
    const tick = () => {
      const s = Math.floor((Date.now() - began) / 1000);
      this.show(`Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      if (s >= LONGEST) this.stop();
    };
    tick();
    this.clock = setInterval(tick, 500);
  }

  stop() {
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
  }
}
