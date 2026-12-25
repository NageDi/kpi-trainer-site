'use strict';
/* Одна система частиц за всей страницей. По прокрутке она перетекает:
   карьер (девять уступов и маршрут) → руда → расплав → график KPI → монограмма.
   Курсор раздвигает частицы, график отвечает на калькулятор. */
(() => {
if (!window.THREE) return;
const canvas = document.createElement('canvas');
canvas.id = 'scene';
canvas.setAttribute('aria-hidden', 'true');
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: false, alpha: true, powerPreference: 'high-performance'}); }
catch { return; }
document.body.prepend(canvas);
const root = document.documentElement;
root.classList.add('gl');

const still = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 900px)').matches || matchMedia('(pointer: coarse)').matches;
const DPR = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);
renderer.setPixelRatio(DPR);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
camera.position.z = 10;

/* Пять форм, в которые складываются одни и те же частицы */
const N = small ? 11000 : 32000;
const shape = () => new Float32Array(N * 3);
const pit = shape(), ore = shape(), melt = shape(), graph = shape(), mark = shape();
const seed = new Float32Array(N), route = new Float32Array(N);
const rnd = Math.random;
const wobble = a => 1 + .09 * Math.sin(3 * a + 1.3) + .05 * Math.sin(7 * a) + .025 * Math.sin(17 * a + 2);
const set = (arr, i, x, y, z) => { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; };

/* монограмма: берём точки внутри контуров логотипа */
const paint2d = document.createElement('canvas');
paint2d.width = paint2d.height = 200;
const g2 = paint2d.getContext('2d');
g2.scale(2, 2);
['M14 81V31L50 13 86 31 72 38 50 27 27 38V74Z', 'M34 71V42L50 34 66 42 54 48 50 46 46 48V65Z',
 'M73 45 86 38V81L73 74Z', 'M54 55 66 49V71L54 65Z'].forEach(d => g2.fill(new Path2D(d)));
const alpha = g2.getImageData(0, 0, 200, 200).data, inside = [];
for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (alpha[(y * 200 + x) * 4 + 3] > 128) inside.push([x, y]);

/* неровный икосаэдр для куска руды */
const solid = new THREE.IcosahedronBufferGeometry(1.9, 0).attributes.position;
const bumps = new Map();
const rock = [];
for (let i = 0; i < solid.count; i += 3) {
  rock.push([0, 1, 2].map(n => {
    const v = new THREE.Vector3().fromBufferAttribute(solid, i + n);
    const key = v.x.toFixed(2) + v.y.toFixed(2) + v.z.toFixed(2);
    if (!bumps.has(key)) bumps.set(key, .68 + rnd() * .62);
    return v.multiplyScalar(bumps.get(key)).multiply(new THREE.Vector3(1.18, .92, 1));
  }));
}

for (let i = 0; i < N; i++) {
  seed[i] = rnd();
  /* карьер */
  route[i] = -1;
  const kind = rnd();
  if (kind < .14) {                                   /* маршрут от дна к бровке */
    const t = rnd(), r = .55 + t * 4.3, a = t * Math.PI * 5;
    route[i] = t;
    set(pit, i, Math.cos(a) * r * wobble(a) * 1.2 + (rnd() - .5) * .08, -.9 + t * 2.5 + .1 + rnd() * .05, Math.sin(a) * r * wobble(a) + (rnd() - .5) * .08);
  } else {                                            /* уступы: бровка, площадка, откос */
    const level = Math.floor(rnd() * 9), a = rnd() * Math.PI * 2, part = rnd();
    let r = .7 + level * .5, y = -.9 + (level + 1) * .27;
    if (part > .45 && part < .75) r += rnd() * .5;
    else if (part >= .75) y -= rnd() * .27;
    set(pit, i, Math.cos(a) * r * wobble(a) * 1.2, y, Math.sin(a) * r * wobble(a));
  }
  /* руда: гранёный кусок — точки на рёбрах и гранях неровного икосаэдра */
  const face = rock[Math.floor(rnd() * rock.length)];
  let w0 = rnd(), w1 = rnd();
  if (w0 + w1 > 1) { w0 = 1 - w0; w1 = 1 - w1; }
  if (rnd() < .45) w1 = 0;                              /* ребро */
  const jitter = () => (rnd() - .5) * .04;
  set(ore, i,
    face[0].x + (face[1].x - face[0].x) * w0 + (face[2].x - face[0].x) * w1 + jitter(),
    face[0].y + (face[1].y - face[0].y) * w0 + (face[2].y - face[0].y) * w1 + jitter(),
    face[0].z + (face[1].z - face[0].z) * w0 + (face[2].z - face[0].z) * w1 + jitter());
  /* расплав */
  const ma = rnd() * Math.PI * 2, mr = Math.sqrt(rnd()) * 7;
  set(melt, i, Math.cos(ma) * mr * 1.3, (rnd() - .5) * .3, Math.sin(ma) * mr * .7);
  /* график: линия и заливка под ней */
  const under = rnd() < .34;
  set(graph, i, -4.2 + rnd() * 8.4, under ? rnd() : 0, (rnd() - .5) * (under ? .5 : .18));
  /* монограмма */
  const p = inside[Math.floor(rnd() * inside.length)];
  set(mark, i, (p[0] + rnd() - 100) / 34, (94 - p[1] - rnd()) / 34, (rnd() - .5) * .5);
}

const geometry = new THREE.BufferGeometry();
const attr = (name, data, size) => geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
attr('position', pit, 3); attr('aOre', ore, 3); attr('aMelt', melt, 3); attr('aGraph', graph, 3); attr('aMark', mark, 3);
attr('aSeed', seed, 1); attr('aRoute', route, 1);

const uniforms = {
  uM: {value: 0}, uK: {value: 1}, uT: {value: 0}, uPx: {value: DPR}, uA: {value: .9}, uDone: {value: .4}, uTurn: {value: 0},
  uMouse: {value: new THREE.Vector2(99, 99)},
  oPit: {value: new THREE.Vector4()}, oOre: {value: new THREE.Vector4()}, oMelt: {value: new THREE.Vector4()},
  oGraph: {value: new THREE.Vector4()}, oMark: {value: new THREE.Vector4()},
  cA: {value: new THREE.Color()}, cB: {value: new THREE.Color()}, cHot: {value: new THREE.Color()}
};
const material = new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, depthTest: false,
  vertexShader: `
attribute vec3 aOre, aMelt, aGraph, aMark;
attribute float aSeed, aRoute;
uniform float uM, uK, uT, uPx, uDone, uTurn;
uniform vec2 uMouse;
uniform vec4 oPit, oOre, oMelt, oGraph, oMark;   /* сдвиг и масштаб каждой формы */
varying float vHot, vTone, vDim;
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float step01(float i) { return smoothstep(0., 1., clamp((uM - i - aSeed * .35) / .65, 0., 1.)); }
void main() {
  /* карьер: медленный облёт, наклон к зрителю */
  vec3 p0 = position;
  p0.xz = turn(uT * .07 + uTurn) * p0.xz;
  p0.yz = turn(-.62) * p0.yz;
  p0 = p0 * oPit.w + oPit.xyz;
  vec3 p1 = aOre;
  p1 += normalize(p1 + .001) * sin(uT * .8 + aSeed * 30.) * .05;
  p1.xz = turn(uT * .18 + uTurn) * p1.xz;
  p1 = p1 * oOre.w + oOre.xyz;
  vec3 p2 = aMelt;
  p2.y += sin(p2.x * 1.4 + uT * 1.1) * .24 + cos(p2.z * 1.7 + uT * .8) * .22;
  p2.yz = turn(-.28) * p2.yz;
  p2 = p2 * oMelt.w + oMelt.xyz;
  float t = (aGraph.x + 4.2) / 8.4;
  float top = -1.3 + (t * 2.3 + .14 * sin(t * 14. + uT * 1.2)) * uK;
  vec3 p3 = vec3(aGraph.x, top - aGraph.y * (top + 1.9), aGraph.z);
  p3.y += sin(uT * 2. + aSeed * 40.) * .012;
  p3 = p3 * oGraph.w + oGraph.xyz;
  vec3 p4 = aMark;
  p4.xz = turn(sin(uT * .5) * .45) * p4.xz;
  p4 = p4 * oMark.w + oMark.xyz;

  float a = step01(0.), b = step01(1.), c = step01(2.), d = step01(3.);
  vec3 p = mix(mix(mix(mix(p0, p1, a), p2, b), p3, c), p4, d);
  /* во время перехода частицы разлетаются по дуге */
  float fly = sin(3.14159 * a) + sin(3.14159 * b) + sin(3.14159 * c) + sin(3.14159 * d);
  p += vec3(sin(aSeed * 91.), cos(aSeed * 53.), sin(aSeed * 17.)) * max(fly, 0.) * .55;

  vec2 away = p.xy - uMouse;
  float push = exp(-dot(away, away) * 1.3);
  p.xy += normalize(away + .0001) * push * .65;
  p.z += push * .5;

  /* пройденная часть маршрута светится и «бежит» */
  float onRoute = step(0., aRoute) * step(aRoute, uDone) * (1. - a);
  float run = pow(.5 + .5 * sin(aRoute * 60. - uT * 4.), 6.);
  /* у каждой формы свой горячий цвет: жилы в руде, гребни расплава, линия графика, знак */
  float veins = a * (1. - b) * step(.82, aSeed);
  float crest = b * (1. - c) * smoothstep(-.05, .42, sin(aMelt.x * 1.4 + uT * 1.1) * .24 + cos(aMelt.z * 1.7 + uT * .8) * .22);
  float curve = c * (1. - d) * (1. - step(.001, aGraph.y));
  float sign = d * (.45 + .55 * step(.5, aSeed));
  float form = max(max(veins, crest), max(curve, sign));
  vHot = max(max(push * .8, form), max(onRoute * (.75 + run * .25), step(.965, aSeed)));
  vTone = aSeed;
  vDim = 1. - .55 * step(0., aRoute) * step(uDone, aRoute) * (1. - a);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.1 + aSeed * 2. + push * 1.6 + onRoute * (1.2 + run * 2.2) + curve * 1.6 + d * .7) * uPx * (8.5 / -mv.z);
}`,
  fragmentShader: `
uniform vec3 cA, cB, cHot;
uniform float uA;
varying float vHot, vTone, vDim;
void main() {
  float d = length(gl_PointCoord - .5);
  if (d > .5) discard;
  vec3 color = mix(mix(cA, cB, vTone), cHot, vHot);
  gl_FragColor = vec4(color, smoothstep(.5, .12, d) * min(1., uA + vHot * .25) * vDim);
}`
});
const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
scene.add(points);

function paint() {
  const light = root.dataset.theme === 'light';
  uniforms.cA.value.set(light ? 0x2f4d66 : 0x4d7896);
  uniforms.cB.value.set(light ? 0x6d5540 : 0x9fc4dc);
  uniforms.cHot.value.set(light ? 0xb04e12 : 0xffb45e);
  material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  material.needsUpdate = true;
}

/* где на экране стоит каждая форма (единицы сцены при камере z = 10) */
function layout() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const halfH = 10 * Math.tan(25 * Math.PI / 180), halfW = halfH * camera.aspect;
  const wide = w > 980;
  const fit = wide ? Math.min(1.15, halfW / 6.6) : Math.min(1, halfW / 4.4);
  uniforms.oPit.value.set(wide ? -halfW * .06 : 0, wide ? -.55 : -1.6, 0, fit);
  uniforms.oOre.value.set(wide ? -halfW * .56 : 0, wide ? -2.35 : -2.4, 0, fit * .72);
  uniforms.oMelt.value.set(0, wide ? -2.7 : -3, -1, wide ? 1 : .7);
  uniforms.oGraph.value.set(wide ? halfW * .46 : 0, wide ? 2.05 : -2.9, 0, wide ? fit * .5 : fit * .7);
  draw(last);
}

/* номер формы: по одной ступени на каждый раздел, дошедший до экрана */
const anchors = ['#courses', '#bot', '#calc', '.final'].map(s => document.querySelector(s));
const clamp = v => Math.min(1, Math.max(0, v));
const target = () => anchors.reduce((sum, el) => sum + clamp((innerHeight * .95 - el.getBoundingClientRect().top) / (innerHeight * .7)), 0);

/* график отвечает на калькулятор */
function graphHeight() {
  const v = id => Number(document.querySelector(id).value) || 0;
  const idx = (v('#k1') + v('#k2') + v('#k3')) / 300, base = v('#base') / 100;
  return Math.max(.25, Math.min(1.6, .3 + Math.min(idx, 1.2) * (.55 + Math.min(base, .5) * 1.2)));
}
let mouseX = 99, mouseY = 99, mouseAt = 0, last = 0, m = 0, k = graphHeight();
function draw(time) {
  const ease = still.matches ? 1 : .085;
  m += (target() - m) * ease;
  k += (graphHeight() - k) * ease;
  const t = still.matches ? 0 : time / 1000;
  const max = document.documentElement.scrollHeight - innerHeight;
  const last4 = anchors[3], pad = parseFloat(getComputedStyle(last4).paddingTop), halfH = 10 * Math.tan(25 * Math.PI / 180);
  const centre = last4.getBoundingClientRect().top + pad * .56;
  uniforms.oMark.value.set(0, halfH * (1 - 2 * centre / innerHeight), 0,
    Math.min(pad * .82 / innerHeight * 2 * halfH / 4.8, halfH * camera.aspect / 2.6));
  uniforms.uM.value = m;
  uniforms.uK.value = k;
  uniforms.uT.value = t;
  uniforms.uTurn.value = max > 0 ? scrollY / max * 5 : 0;
  uniforms.uDone.value = still.matches ? 1 : Math.min(1, .28 + t * .11 + scrollY / innerHeight);
  /* за текстом частицы приглушаются, на первом экране и в финале — ярче */
  const calm = clamp(m) * (1 - clamp(m - 3));
  const light = root.dataset.theme === 'light';
  uniforms.uA.value = ((small ? .75 : .92) - calm * (small ? .35 : .3)) * (light ? .8 : 1);
  if (time - mouseAt > 2500) mouseX = mouseY = 99;
  uniforms.uMouse.value.set(mouseX, mouseY);
  renderer.render(scene, camera);
}
function frame(time) {
  requestAnimationFrame(frame);
  if (document.hidden || still.matches) return;
  last = time;
  draw(time);
}

addEventListener('resize', layout);
addEventListener('pointermove', e => {
  const halfH = 10 * Math.tan(25 * Math.PI / 180);
  mouseX = (e.clientX / innerWidth * 2 - 1) * halfH * camera.aspect;
  mouseY = -(e.clientY / innerHeight * 2 - 1) * halfH;
  mouseAt = performance.now();
}, {passive: true});
addEventListener('scroll', () => { if (still.matches) draw(0); }, {passive: true});
new MutationObserver(() => { paint(); draw(last); }).observe(root, {attributes: true, attributeFilter: ['data-theme']});
canvas.addEventListener('webglcontextlost', () => { root.classList.remove('gl'); canvas.remove(); });
paint();
layout();
requestAnimationFrame(frame);
})();
