import { CENTER, MAP } from './spatial-destinations.js';
import { createWorld } from './spatial-world.js';

const LIMITS = {
  high: { ratio: 1.55, pixels: 1450000, dust: 125, grid: .85 },
  balanced: { ratio: 1.22, pixels: 850000, dust: 65, grid: 1.2 },
  reduced: { ratio: 1, pixels: 540000, dust: 32, grid: 1.8 },
};

const dust = Array.from({ length: 125 }, (_, index) => ({
  x: ((index * 439 + 53) % 1019) / 1019,
  y: ((index * 371 + 99) % 1021) / 1021,
  alpha: .12 + (index % 7) * .054,
  size: index % 12 === 0 ? 1.45 : .8,
}));

export function createProjector(camera, width, height) {
  const { x, y, z, pitch, yaw, distance } = camera;
  const sinX = Math.sin(pitch), cosX = Math.cos(pitch);
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
  const focal = Math.min(height * 1.07, width * 1.22);
  return point => {
    const dx = point[0] - x, dy = point[1] - y, dz = point[2] - z;
    const forward = sinY * dx + cosY * dz;
    const depth = distance - (forward * cosX + dy * sinX);
    if (depth < .6) return null;
    return [
      width * .5 + (cosY * dx - sinY * dz) * focal / depth,
      height * .535 + (forward * sinX - dy * cosX) * focal / depth,
      depth,
    ];
  };
}

function trace(ctx, points, closed = false) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  if (closed) ctx.closePath();
}

function energyPoint(points, fraction) {
  const t = fraction * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  return points[i].map((coordinate, axis) => coordinate + (points[i + 1][axis] - coordinate) * (t - i));
}

export class SpatialRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D no disponible');
    this.world = createWorld();
    this.gridCache = new Map();
  }

  configure(width, height, level, accent) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.level = level;
    this.limits = LIMITS[level];
    this.accent = accent;
    const ratio = Math.min(devicePixelRatio || 1, this.limits.ratio, Math.sqrt(this.limits.pixels / (this.width * this.height)));
    const pixelWidth = Math.max(1, Math.round(this.width * ratio));
    const pixelHeight = Math.max(1, Math.round(this.height * ratio));
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
  }

  ink(color) {
    return color === '@accent' ? this.accent : color;
  }

  grid(project, route, settled) {
    const { ctx } = this;
    const target = this.world.models.find(model => model.destination.id === route);
    const tight = settled && target;
    const [ox, oz] = tight ? target.destination.position : [0, 0];
    const range = tight ? 7.2 : 13.8;
    const divisions = Math.ceil(range / this.limits.grid);
    const key = [ox, oz, range, divisions].join('/');
    if (!this.gridCache.has(key)) {
      const lines = [];
      for (let i = -divisions; i <= divisions; i++) {
        const offset = i * range / divisions;
        lines.push([[ox + offset, -.19, oz - range], [ox + offset, -.19, oz + range]]);
        lines.push([[ox - range, -.19, oz + offset], [ox + range, -.19, oz + offset]]);
      }
      this.gridCache.set(key, lines);
    }
    ctx.beginPath();
    for (const [a, b] of this.gridCache.get(key)) {
      const p = project(a), q = project(b);
      if (!p || !q) continue;
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    ctx.strokeStyle = 'rgba(114,172,190,.14)';
    ctx.lineWidth = .7;
    ctx.stroke();
  }

  routes(project, route, time) {
    const { ctx } = this;
    for (const [index, link] of this.world.routes.entries()) {
      const points = link.points.map(project);
      if (points.includes(null)) continue;
      trace(ctx, points);
      ctx.globalAlpha = link.main ? .56 : .43;
      ctx.strokeStyle = link.color;
      ctx.lineWidth = link.main ? 1.25 : .72;
      ctx.stroke();
      if (link.main && this.level !== 'reduced') {
        const light = project(energyPoint(link.points, (time / 1550 + index * .23) % 1));
        if (light) {
          ctx.globalAlpha = .94;
          ctx.fillStyle = route === MAP ? this.accent : link.color;
          ctx.fillRect(light[0] - 1.4, light[1] - 1.4, 2.8, 2.8);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  draw(camera, route, time = 0, settled = false, inspected = -1) {
    const { ctx, width, height } = this;
    ctx.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const project = createProjector(camera, width, height);

    ctx.fillStyle = '#a8d7de';
    for (const star of dust.slice(0, this.limits.dust)) {
      ctx.globalAlpha = star.alpha;
      const x = ((star.x + camera.x * .002 + .5) % 1 + 1) % 1;
      ctx.fillRect(x * width, star.y * height, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    this.grid(project, route, settled);
    this.routes(project, route, time);

    const shapes = [];
    for (const model of this.world.models) {
      const { id, position: [x, z] } = model.destination;
      const anchor = project([x, .5, z]);
      if (!anchor) continue;
      const margin = 4.5 * Math.min(height * 1.07, width * 1.22) / anchor[2] + 32;
      if (anchor[0] < -margin || anchor[0] > width + margin || anchor[1] < -margin || anchor[1] > height + margin) continue;
      const omitDetail = this.level === 'reduced' || (route === MAP && this.level !== 'high');
      const alpha = route === MAP || id === route ? 1 : .58;
      for (const shape of [...model.faces, ...model.lines]) {
        if (omitDetail && shape.detail) continue;
        const points = shape.points.map(project);
        if (points.includes(null)) continue;
        const depth = points.reduce((sum, point) => sum + point[2], 0) / points.length;
        shapes.push({ shape, points, depth: depth - (shape.fill ? 0 : .11), alpha });
      }
    }

    shapes.sort((a, b) => b.depth - a.depth);
    ctx.lineJoin = 'round';
    for (const { shape, points, alpha } of shapes) {
      trace(ctx, points, Boolean(shape.fill));
      ctx.globalAlpha = alpha;
      if (shape.fill) {
        ctx.fillStyle = shape.fill;
        ctx.fill();
      }
      ctx.strokeStyle = this.ink(shape.edge ?? shape.color);
      ctx.lineWidth = shape.width ?? .85;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (inspected >= 0 && settled) this.drawInspection(project, route, inspected);
    if (route === MAP || route === CENTER) {
      const tip = project([0, 5.34, 0]);
      if (tip) {
        ctx.fillStyle = this.accent;
        ctx.fillRect(tip[0] - 1.75, tip[1] - 1.75, 3.5, 3.5);
      }
    }
    return project;
  }

  drawInspection(project, route, index) {
    const { ctx } = this;
    const model = this.world.models.find(item => item.destination.id === route);
    const points = {
      layers: [[-.1, .43, .85], [-.15, 1.1, .85], [-.3, 1.77, .85], [.96, 2.9, -.49]],
      racks: [[-.86, 2.93, .76], [.86, 3.4, .51], [0, 3.78, -.49]],
      network: [[-1.52, 1.33, .79], [0, 2.12, .03], [1.59, 1.1, .68]],
      interface: [[-1.39, 2.24, -.63], [-.01, 2.51, -.1], [1.37, 2.78, .43]],
      sequence: [[-1.98, .77, .47], [-.66, 1.04, .15], [.66, 1.31, -.17], [1.98, 1.58, -.49]],
    }[model?.destination.resource];
    if (!points?.[index]) return;
    const position = project(model.point(points[index]));
    if (!position) return;
    const [x, y] = position;
    ctx.strokeStyle = this.accent;
    ctx.fillStyle = this.accent;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x - 9, y - 9, 18, 18);
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }

  release() {
    this.canvas.width = this.canvas.height = 1;
    this.gridCache.clear();
  }
}
