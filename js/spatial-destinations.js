import { PROCESS_STAGES } from './process-stages.js';

export const MAP = 'mapa';
export const CENTER = 'centro';
export const MAP_CAMERA = Object.freeze({ x: 0, y: 0, z: 0, distance: 29.4, pitch: .83, yaw: .02 });

const destinations = [
  {
    id: CENTER, name: 'Centro de operaciones', short: 'Centro', sector: 'Núcleo', position: [0, 0],
    connections: ['software', 'vps', 'automatizacion', 'diseno', 'proceso'],
    resource: 'core', color: '#54b8ba', camera: { distance: 12.8, height: 2.15, yaw: -.33 },
    marker: [0, 5.35, 0], motion: 1,
    compact: { distance: 1.06 },
  },
  {
    id: 'software', name: 'Desarrollo de software', short: 'Software', sector: 'Desarrollo', position: [-6.65, -4.15],
    connections: ['vps', 'diseno'], resource: 'layers', color: '#83e1e2',
    camera: { distance: 11.1, height: 1.95, yaw: .54 }, marker: [0, 2.9, 0], motion: .92,
    compact: { distance: 1.08 },
  },
  {
    id: 'vps', name: 'Infraestructura VPS', short: 'VPS', sector: 'Infraestructura', position: [6.45, -4.35],
    connections: ['automatizacion'], resource: 'racks', color: '#8bbdff',
    camera: { distance: 11.5, height: 1.85, yaw: .49 }, marker: [0, 3.9, 0], motion: 1,
    compact: { distance: 1.08 },
  },
  {
    id: 'automatizacion', name: 'Integración y automatización', short: 'Integración', sector: 'Integración', position: [8.1, 2.6],
    connections: ['proceso'], resource: 'network', color: '#8ef2c6',
    camera: { distance: 11.2, height: 1.05, yaw: .28 }, marker: [0, 2.2, 0], motion: 1,
    compact: { distance: 1.06 },
  },
  {
    id: 'diseno', name: 'Diseño digital y experiencia', short: 'Diseño', sector: 'Experiencia', position: [-8.05, 2.6],
    connections: ['proceso'], resource: 'interface', color: '#c3adff',
    camera: { distance: 11.3, height: 1.65, yaw: .22 }, marker: [0, 2.75, 0], motion: .94,
    compact: { distance: 1.08 },
  },
  {
    id: 'proceso', name: 'Proceso de trabajo', short: 'Proceso', sector: 'Proceso', position: [0, 6.9],
    connections: [], resource: 'sequence', color: '#f3cd8f',
    camera: { distance: 11.8, height: 1.2, yaw: .16 }, marker: [0, 2, 0], motion: .99,
    compact: { distance: 1.08 },
    stages: PROCESS_STAGES,
  },
];

export const DESTINATIONS = Object.freeze(destinations.map(destination => Object.freeze(destination)));
export const DESTINATION_BY_ID = Object.freeze(Object.fromEntries(DESTINATIONS.map(destination => [destination.id, destination])));

export function destinationRoute(hash) {
  const id = hash.replace(/^#/, '');
  return Object.hasOwn(DESTINATION_BY_ID, id) ? id : MAP;
}

export function cameraFor(route, compact = false) {
  if (route === MAP) return { ...MAP_CAMERA, pitch: compact ? .95 : MAP_CAMERA.pitch, distance: compact ? 32.2 : MAP_CAMERA.distance };
  const destination = DESTINATION_BY_ID[route];
  const [x, z] = destination.position;
  return {
    x, y: destination.camera.height, z,
    distance: destination.camera.distance * (compact ? destination.compact.distance : 1),
    pitch: route === CENTER ? .62 : .56,
    yaw: destination.camera.yaw,
  };
}

export function interpolateCamera(from, to, progress, lift) {
  if (progress <= 0) return { ...from };
  if (progress >= 1) return { ...to };
  const t = progress;
  const ease = t * t * (3 - 2 * t);
  const mix = key => from[key] + (to[key] - from[key]) * ease;
  const arc = Math.sin(Math.PI * ease) ** 2 * lift;
  return {
    x: mix('x'), y: mix('y'), z: mix('z'),
    yaw: mix('yaw'), pitch: mix('pitch') + arc * .025,
    distance: mix('distance') + arc,
  };
}
