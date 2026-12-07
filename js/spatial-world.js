import { CENTER, DESTINATIONS, DESTINATION_BY_ID } from './spatial-destinations.js';

const TAU = Math.PI * 2;
const FACE = ['#142835', '#091923', '#10222e', '#1b3240', '#0a1822'];
const GLASS = ['#204451', '#0e2632', '#132c3a', '#245060', '#102735'];

class Model {
  constructor(destination) {
    this.destination = destination;
    this.faces = [];
    this.lines = [];
  }

  point([x, y, z]) {
    const [ox, oz] = this.destination.position;
    return [x + ox, y, z + oz];
  }

  face(points, fill, edge = '#254452', detail = false) {
    this.faces.push({ points: points.map(point => this.point(point)), fill, edge, detail });
  }

  line(points, color = this.destination.color, width = 1, detail = false) {
    this.lines.push({ points: points.map(point => this.point(point)), color, width, detail });
  }

  prism(top, bottom, palette = FACE, edge, detail = false) {
    const lower = top.map(([x, , z]) => [x, bottom, z]);
    this.face(top, palette[0], edge, detail);
    for (let i = 0; i < top.length; i++) {
      const next = (i + 1) % top.length;
      this.face([top[i], lower[i], lower[next], top[next]], palette[1 + i % 4], edge, detail);
    }
  }

  box(x, y, z, width, height, depth, palette, edge, detail) {
    const left = x - width / 2, right = x + width / 2;
    const back = z - depth / 2, front = z + depth / 2, top = y + height;
    this.prism([[left, top, back], [right, top, back], [right, top, front], [left, top, front]], y, palette, edge, detail);
  }

  loop(x, y, z, radius, sides, phase = Math.PI / 8) {
    return Array.from({ length: sides }, (_, i) => {
      const angle = phase + TAU * i / sides;
      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });
  }

  ring(x, y, z, radius, sides, color, width = 1) {
    const points = this.loop(x, y, z, radius, sides);
    this.line([...points, points[0]], color, width);
  }

  panel(x, y, z, width, height, fill = '#112b39', edge = this.destination.color) {
    this.face([[x, y, z], [x + width, y, z], [x + width, y + height, z], [x, y + height, z]], fill, edge);
  }

  platform(radius) {
    this.prism(this.loop(0, .12, 0, radius, 8), -.3, FACE, '#31515c');
    this.ring(0, .14, 0, radius * .96, 8, this.destination.color, 1.15);
    this.ring(0, .15, 0, radius * .84, 8, '#35525c');
    for (let i = -3; i <= 3; i++) {
      this.line([[i * .28 - .07, .16, radius * .86], [i * .28 + .07, .16, radius * .86]], this.destination.color, 1, true);
    }
  }
}

function core(model) {
  model.platform(3.4);
  model.prism(model.loop(0, .48, 0, 2.26, 8), .12, GLASS, '#52706a');
  model.ring(0, .51, 0, 2.06, 8, '@accent', 1.35);
  model.ring(0, .52, 0, 1.66, 8, '#73957b');
  for (const [x, z] of [[-1.82, .6], [1.82, .6], [-1.2, -1.13], [1.2, -1.13]]) {
    model.box(x, .45, z, .34, 1.18, .44, FACE, '#3a6770');
    model.box(x, 1.63, z, .47, .12, .58, GLASS, '@accent');
    model.line([[x, .58, z + .227], [x, 1.53, z + .227]], '@accent', 1);
  }
  model.box(0, .48, 0, 1.64, 3.33, 1.48, GLASS, '#4e777d');
  model.box(0, 3.81, 0, 1.94, .18, 1.68, GLASS, '@accent');
  model.box(0, 3.99, 0, 1.02, .35, 1, FACE, '#648a7f');
  model.box(0, 4.34, 0, .32, .43, .34, GLASS, '@accent');
  model.line([[0, 4.77, 0], [0, 5.34, 0]], '@accent', 1.6);
  for (let i = 0; i < 11; i++) {
    const y = .8 + i * .25;
    const color = i % 3 === 0 ? '@accent' : '#507e77';
    model.line([[-.65, y, .746], [.23 + (i % 4) * .12, y, .746]], color, i % 3 === 0 ? 1.6 : .8);
  }
  for (const x of [-.53, -.33, .38, .58]) {
    model.line([[x, .62, .75], [x, 3.67, .75]], '#50797a', .7, true);
  }
  model.line([[.823, .75, .49], [.823, 3.64, .49], [.823, 3.64, -.5]], '@accent', 1.4);
}

function layers(model) {
  model.platform(2.8);
  for (const [x, z] of [[-1.42, -.99], [1.42, -.99], [1.42, .99], [-1.42, .99]]) {
    model.line([[x, .2, z], [x, 2.71, z]], '#407080', 1.05);
  }
  for (let i = 0; i < 4; i++) {
    const y = .28 + i * .67, shift = i * -.15;
    model.box(shift, y, 0, 3.15, .14, 1.96, i % 2 ? FACE : GLASS, '#578a9b');
    model.line([[shift - 1.47, y + .15, .83], [shift + 1.31, y + .15, .83]], model.destination.color, 1.25);
    for (let j = 0; j < 4; j++) {
      const x = shift - 1.15 + j * .61;
      model.box(x, y + .14, -.26, .33, .06, .61, GLASS, j === i ? model.destination.color : '#416572', true);
    }
    model.line([[shift - 1.34, y + .151, -.64], [shift + .52, y + .151, -.64], [shift + 1.24, y + .151, .12]], '#729cb0', .8, true);
  }
  const [x, z] = [.96, -.49];
  for (let i = 0; i < 3; i++) {
    model.prism(model.loop(x, 2.52 + i * .17, z, .37, 10), 2.39 + i * .17, GLASS, model.destination.color);
  }
}

function racks(model) {
  model.platform(2.83);
  const racks = [[-.86, .33, 2.65], [.86, .08, 3.15], [0, -.93, 3.5]];
  for (const [x, z, height] of racks) {
    model.box(x, .15, z, .96, height, .84, FACE, '#49657e');
    model.box(x, height + .15, z, 1.05, .11, .92, GLASS, model.destination.color);
    for (let y = .37; y < height - .04; y += .31) {
      model.panel(x - .39, y, z + .426, .78, .19, '#152b40', '#59789b');
      model.line([[x - .28, y + .094, z + .434], [x - .04, y + .094, z + .434]], '#557194', 1, true);
      model.line([[x + .19, y + .095, z + .435], [x + .29, y + .095, z + .435]], model.destination.color, 1.6);
    }
    model.line([[x + .46, .19, z + .429], [x + .46, height + .12, z + .429]], '#6d9cc3', .8);
  }
  model.line([[-1.66, .18, .45], [-1.66, .18, 1.37], [1.44, .18, 1.37], [1.65, .18, 1.15]], model.destination.color, 1.25);
}

function network(model) {
  model.platform(2.94);
  const nodes = [[-1.5, -.67], [-1.52, .79], [0, .03], [1.48, -.93], [1.59, .68]];
  for (const [i, [x, z]] of nodes.entries()) {
    if (i !== 2) {
      model.line([[0, .17, .03], [x * .55, .17, .03], [x, .17, z]], model.destination.color, 1.55);
      model.line([[0, .19, .24], [x * .55, .19, .24], [x, .19, z + .19]], '#30675a', .9, true);
    }
    const height = i === 2 ? 1.82 : .8 + (i % 2) * .31;
    const radius = i === 2 ? .52 : .36;
    model.prism(model.loop(x, height, z, radius, 6), .18, GLASS, '#4d8777');
    model.ring(x, height + .02, z, radius, 6, model.destination.color);
    model.ring(x, height + .025, z, radius * .66, 6, model.destination.color);
    model.line([[x, height, z], [x, height + .3, z]], model.destination.color, 1.2);
  }
}

function interfaceModel(model) {
  model.platform(2.91);
  for (let i = 0; i < 3; i++) {
    const left = -2 + i * 1.38, z = -.63 + i * .53, base = .43 + i * .13;
    model.box(left + .62, .16, z, 1.27, .12, .82, FACE, '#7b6d9b');
    model.line([[left + .08, .29, z], [left + .08, base, z]], '#8d7aae');
    model.line([[left + 1.14, .29, z], [left + 1.14, base, z]], '#8d7aae');
    const height = 1.81 + i * .14;
    model.panel(left, base, z, 1.22, height, ['#151e32', '#242140', '#302752'][i], model.destination.color);
    model.panel(left + .1, base + height - .25, z + .012, 1.01, .12, '#514374', '#8273a6');
    model.panel(left + .1, base + height - .95, z + .012, 1.01, .57, i === 2 ? '#635396' : '#292746', '#a08bc2');
    model.panel(left + .1, base + .18, z + .012, .42, .48, '#282c48', '#8472b5');
    model.panel(left + .6, base + .18, z + .012, .51, .48, '#333052', '#8472b5');
    model.line([[left + .18, base + height - .81, z + .02], [left + .85, base + height - .81, z + .02]], model.destination.color, 1.2);
  }
}

function sequence(model) {
  model.platform(3.12);
  const positions = model.destination.stages.map((_, i) => [i * 1.32 - 1.98, .47 - i * .32]);
  model.line(positions.map(([x, z]) => [x, .22, z]), model.destination.color, 1.65);
  for (const [i, [x, z]] of positions.entries()) {
    const height = .49 + i * .27;
    model.box(x, .16, z, .89, height, .89, GLASS, '#8f7859');
    model.box(x, .16 + height, z, .82, .1, .82, FACE, model.destination.color);
    model.line([[x - .31, height + .28, z], [x + .31, height + .28, z]], model.destination.color, 1.25);
    model.line([[x, height + .28, z - .31], [x, height + .28, z + .31]], model.destination.color, 1.25);
  }
}

const build = { core, layers, racks, network, interface: interfaceModel, sequence };

export function createWorld() {
  const models = DESTINATIONS.map(destination => {
    const model = new Model(destination);
    build[destination.resource](model);
    return model;
  });
  const routes = [];
  for (const destination of DESTINATIONS) {
    for (const target of destination.connections) {
      const [x, z] = destination.position;
      const [tx, tz] = DESTINATION_BY_ID[target].position;
      const main = destination.id === CENTER;
      const cut = main ? .34 : .52;
      const bend = x + (tx - x) * cut;
      const points = [[x, -.09, z], [bend, -.09, z], [tx, -.09, tz]];
      routes.push({ points, color: main ? DESTINATION_BY_ID[target].color : '#43606e', main });
    }
  }
  return { models, routes };
}
