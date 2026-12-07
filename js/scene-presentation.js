import { isSceneVideo, resolveQuality } from './scene-config.js';
import { paintPose, paintWords, sampleTrack, sceneTracks } from './scene-motion.js';
import { SceneAtmosphere } from './scene-atmosphere.js';

const ZERO = { x: 0, y: 0 };
const QUALITY_ORDER = ['high', 'balanced', 'reduced'];

function steadyTime(track, timing, time, exit) {
  if (time === null || track.drift) return time;
  const [entryStart, entryEnd] = timing.entry;
  const [holdStart, holdEnd] = timing.hold;
  const [exitStart, exitEnd] = timing.exit;
  if (exit && track.exit.effect !== 'none' && time >= exitStart) return Math.min(time, exitEnd);
  if (track.hold.effect !== 'none' && time >= holdStart && time < holdEnd) return time;
  return track.entry.effect === 'none' ? 0 : Math.max(entryStart, Math.min(time, entryEnd));
}

export class ScenePresentation {
  constructor(entry, { reduced, compact, preview, constrained, cap }) {
    this.entry = entry;
    this.preview = preview;
    this.pointer = { ...ZERO };
    this.target = { ...ZERO };
    this.lastTime = null;
    this.lastPaintedAt = -Infinity;
    this.constraints = { reduced, compact, constrained, cap };
    this.tracks = sceneTracks(entry);
    this.setQuality();
  }

  setQuality(options = {}) {
    Object.assign(this.constraints, options);
    const scene = this.entry.cinematic;
    let quality = resolveQuality(scene.quality, this.constraints);
    if (this.constraints.cap && scene.quality === 'auto') {
      quality = QUALITY_ORDER[Math.max(QUALITY_ORDER.indexOf(quality), QUALITY_ORDER.indexOf(this.constraints.cap))];
    }
    if (quality === this.quality) return;
    this.quality = quality;
    this.entry.backdrop.dataset.sceneQuality = quality;
    if (quality === 'reduced') {
      this.atmosphere?.destroy();
      this.atmosphere = null;
      this.releaseVideo();
    } else if (!this.atmosphere && scene.atmosphere.type !== 'none') {
      this.atmosphere = new SceneAtmosphere(this.entry.backdrop, scene.atmosphere, this.entry.banner.id);
    }
  }

  activate(playing) {
    this.active = true;
    this.setPlaying(playing);
  }

  setPlaying(playing) {
    if (this.playing === Boolean(playing) && (this.video || !playing)) return;
    this.playing = Boolean(playing);
    if (!this.active || this.quality === 'reduced') return;
    if (this.playing && !this.video && !this.failedVideo && this.entry.cinematic.video.enabled && isSceneVideo(this.entry.banner.videoBlob)) {
      this.mountVideo();
    } else if (this.video) {
      if (this.playing) this.video.play().catch(() => {});
      else this.video.pause();
    }
  }

  mountVideo({ play = true, time = 0 } = {}) {
    const video = document.createElement('video');
    const config = this.entry.cinematic.video;
    this.video = video;
    this.videoUrl = URL.createObjectURL(this.entry.banner.videoBlob);
    video.className = 'scene-video';
    video.setAttribute('aria-hidden', 'true');
    const shade = document.createElement('span');
    shade.className = 'scene-video-shade';
    this.videoShade = shade;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = config.loop;
    video.preload = play ? 'metadata' : 'auto';
    video.addEventListener('loadedmetadata', () => {
      if (this.video === video && this.preview) this.seekVideo(this.pendingVideoTime ?? time);
    }, { once: true });
    video.style.objectFit = config.fit;
    video.style.objectPosition = config.x + '% ' + config.y + '%';
    video.addEventListener('loadeddata', () => {
      if (this.video === video && this.active && (this.playing || this.preview)) video.dataset.ready = '';
    }, { once: true });
    video.addEventListener('error', () => {
      if (this.video !== video) return;
      this.failedVideo = true;
      this.entry.backdrop.dataset.videoState = 'fallback';
      this.releaseVideo();
    }, { once: true });
    this.entry.backdrop.querySelector('.backdrop__scene').append(video, shade);
    video.src = this.videoUrl;
    if (play) video.play().catch(() => {
      if (this.video !== video || !this.playing) return;
      this.failedVideo = true;
      this.entry.backdrop.dataset.videoState = 'fallback';
      this.releaseVideo();
    });
  }

  seekVideo(time) {
    if (!this.preview || this.quality === 'reduced') return;
    this.pendingVideoTime = time;
    if (!this.video && !this.failedVideo && this.entry.cinematic.video.enabled && isSceneVideo(this.entry.banner.videoBlob)) {
      this.mountVideo({ play: false, time });
    }
    const video = this.video;
    if (!video) return;
    const duration = Number.isFinite(video.duration) ? video.duration :
      video.seekable.length ? video.seekable.end(video.seekable.length - 1) : 0;
    if (!duration) return;
    const seconds = time / 1000;
    const frame = video.loop ? seconds % duration : Math.min(duration, seconds);
    if (Math.abs(video.currentTime - frame) > .055) video.currentTime = frame;
  }

  point(event, bounds) {
    if (this.quality === 'reduced' || this.preview || event.pointerType === 'touch') return false;
    if (!bounds.width || !bounds.height || !this.tracks.some(({ track }) => track.pointer) && !this.atmosphere) return false;
    this.target.x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    this.target.y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    return true;
  }

  resetPointer() {
    this.target = { ...ZERO };
  }

  retireAtmosphere() {
    this.atmosphere?.destroy();
    this.atmosphere = null;
  }

  sample(time, { exit = true, pointer = true, now = performance.now() } = {}) {
    this.lastTime = time;
    const reduced = this.quality === 'reduced';
    if (pointer && !reduced && !this.preview) {
      this.pointer.x += (this.target.x - this.pointer.x) * .14;
      this.pointer.y += (this.target.y - this.pointer.y) * .14;
    }
    const samplePointer = this.preview ? ZERO : this.pointer;
    for (const record of this.tracks) {
      const { id, node, track, timing, words } = record;
      const background = id === 'background';
      const separated = background && this.entry.backdrop.hasAttribute('data-frame-separated');
      const at = reduced ? null : steadyTime(track, timing, time, exit);
      const x = track.pointer ? Math.round(samplePointer.x * 1000) : 0;
      const y = track.pointer ? Math.round(samplePointer.y * 1000) : 0;
      const last = record.painted;
      if (last && last.at === at && last.x === x && last.y === y && last.exit === exit &&
          last.separated === separated && last.quality === this.quality) continue;
      record.painted = { at, x, y, exit, separated, quality: this.quality };
      if (separated) {
        node.style.removeProperty('transform');
        node.style.removeProperty('clip-path');
        node.style.removeProperty('filter');
        node.style.setProperty('--scene-opacity', String(track.opacity / 100));
        continue;
      }
      paintPose(node, sampleTrack(track, timing, at, {
        exit, pointer: samplePointer, static: reduced, quality: this.quality, background, skipEntry: Boolean(words.length),
      }));
      if (words.length) paintWords(words, timing, track.entry, at);
    }
    if (time === null || now - this.lastPaintedAt >= (this.quality === 'high' ? 40 : 62)) {
      this.atmosphere?.draw(time ?? 0, this.quality, samplePointer);
      this.lastPaintedAt = now;
    }
  }

  refresh() {
    this.tracks = sceneTracks(this.entry);
    this.sample(this.lastTime);
  }

  releaseVideo() {
    if (!this.video) return;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.remove();
    this.videoShade?.remove();
    this.video.load();
    URL.revokeObjectURL(this.videoUrl);
    this.video = null;
  }

  destroy() {
    this.active = false;
    this.releaseVideo();
    this.atmosphere?.destroy();
    delete this.entry.backdrop.dataset.sceneQuality;
    delete this.entry.backdrop.dataset.videoState;
    this.atmosphere = null;
    for (const { node } of this.tracks) {
      delete node.dataset.sceneLayer;
      for (const key of ['transform', 'filter', 'clip-path', '--scene-opacity']) node.style.removeProperty(key);
      node.querySelectorAll('.scene-words').forEach(group => group.replaceWith(document.createTextNode(group.textContent)));
    }
    this.entry.slide.removeAttribute('data-directed');
  }
}
