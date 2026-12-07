const TAU = Math.PI * 2;

function seededRandom(id) {
  let seed = Array.from(String(id)).reduce((hash, letter) => (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0, 2166136261);
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export class SceneAtmosphere {
  constructor(host, settings, id) {
    const random = seededRandom(id);
    this.points = Array.from({ length: 120 }, () => ({
      x: random(), y: random(), z: random(), phase: random() * TAU,
    }));
    this.settings = settings;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'scene-atmosphere';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.context = this.canvas.getContext('2d');
    host.insertBefore(this.canvas, host.querySelector('.backdrop__shade'));
    this.resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.width = width;
      this.height = height;
      if (this.last) this.draw(...this.last);
    });
    this.resize.observe(this.canvas);
  }

  draw(time, quality, pointer) {
    const { context: ctx, width, height, settings } = this;
    this.last = [time, quality, pointer];
    if (!ctx || !width || !height) return;
    const limit = quality === 'high' ? 1080 : 620;
    const density = Math.min(devicePixelRatio, limit / Math.max(width, height));
    const pixelWidth = Math.max(1, Math.round(width * density));
    const pixelHeight = Math.max(1, Math.round(height * density));
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { type, color, opacity, count, size, speed, intensity, depth } = settings;
    if (quality === 'reduced' || !count || !opacity || type === 'none') return;
    const amount = Math.ceil(count * (quality === 'high' ? 1.2 : .55));
    const period = time / 1000 * speed / 60;
    const shiftX = pointer.x * depth / 100 * 22;
    const shiftY = pointer.y * depth / 100 * 17;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    const power = intensity / 100;
    const alpha = opacity / 100;

    if (type === 'grid') {
      const gap = Math.max(15, 80 - count / 2 + size / 5);
      const offset = (period * 17) % gap;
      ctx.globalAlpha = alpha * power * .7;
      ctx.beginPath();
      for (let x = offset + shiftX; x < width; x += gap) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = offset + shiftY; y < height; y += gap) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      return;
    }

    if (type === 'energy' || type === 'waves') {
      const bands = Math.ceil(amount / 9);
      ctx.globalAlpha = alpha * (.2 + power * .55);
      const light = ctx.createLinearGradient(0, 0, width, 0);
      light.addColorStop(0, color + '00');
      light.addColorStop(.31, color + '48');
      light.addColorStop(.67, color);
      light.addColorStop(1, color + '60');
      ctx.strokeStyle = light;
      for (let band = 0; band < bands; band++) {
        const y = height * (.21 + band * .085) + shiftY;
        ctx.beginPath();
        for (let x = 0; x <= width + 18; x += 18) {
          const angle = x / width * (type === 'energy' ? 3.7 : 7.6) + period + band * .42;
          const heightAtX = y + Math.sin(angle) * (12 + size * .55) * power;
          if (x === 0) ctx.moveTo(x, heightAtX);
          else ctx.lineTo(x, heightAtX);
        }
        ctx.stroke();
      }
      return;
    }

    for (const p of this.points.slice(0, type === 'orbs' ? Math.max(1, Math.ceil(amount / 10)) : amount)) {
      const movement = period * (.08 + p.z * .07);
      const x = p.x * width + Math.sin(movement + p.phase) * (9 + depth / 2) + shiftX * p.z;
      const y = p.y * height + Math.cos(movement + p.phase) * (7 + depth / 3) + shiftY * p.z;
      const radius = (.55 + size / 40) * (.4 + p.z);
      const edgeFade = Math.max(.14, Math.min(1, (x / width - .05) * 2.8));
      ctx.globalAlpha = alpha * (.2 + p.z * .65) * (.35 + power * .65) * edgeFade;
      if (type === 'orbs') {
        const extent = radius * 29 + size * 1.6;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, extent);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, color + '00');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - extent, y - extent, extent * 2, extent * 2);
      } else if (type === 'geometry') {
        const side = radius * 4.3;
        ctx.beginPath();
        ctx.moveTo(x, y - side);
        ctx.lineTo(x + side, y);
        ctx.lineTo(x, y + side);
        ctx.lineTo(x - side, y);
        ctx.closePath();
        ctx.stroke();
      } else {
        if (type === 'stars' || type === 'dust') ctx.globalAlpha *= .35 + .65 * (1 + Math.sin(p.phase + period)) / 2;
        ctx.beginPath();
        ctx.arc(x, y, radius * (type === 'dust' ? .62 : 1), 0, TAU);
        ctx.fill();
      }
    }
  }

  destroy() {
    this.resize.disconnect();
    this.canvas.remove();
  }
}
