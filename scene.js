'use strict';
/* 3D-карьер за страницей: девять уступов — девять разделов банка, по ним поднимается маршрут.
   Камера движется вместе с прокруткой. Без WebGL остаётся фотография на первом экране. */
(() => {
if (!window.THREE) return;
const canvas = document.createElement('canvas');
canvas.id = 'scene';
canvas.setAttribute('aria-hidden', 'true');
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'low-power'}); }
catch { return; }
document.body.prepend(canvas);
const root = document.documentElement;
root.classList.add('gl');

const still = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 760px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x101a24, 34, 80);
const camera = new THREE.PerspectiveCamera(38, 1, .1, 200);
const hemi = new THREE.HemisphereLight(0xffffff, 0x223344, .7);
const sun = new THREE.DirectionalLight(0xffd9ae, .9);
sun.position.set(-18, 26, 10);
scene.add(hemi, sun);

/* Геометрия карьера */
const LEVELS = 9, H = 1.05, SEG = small ? 72 : 128;
const radius = level => 3.6 + level * 1.75;
const wobble = a => 1 + .075 * Math.sin(3 * a + 1.3) + .04 * Math.sin(7 * a) + .018 * Math.sin(17 * a + 2);
const point = (r, a, y) => new THREE.Vector3(Math.cos(a) * r * wobble(a) * 1.22, y, Math.sin(a) * r * wobble(a));
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* Кольцо из граней с разной яркостью: так поверхность читается как порода. */
function ring(r0, y0, r1, y1, shade) {
  const pos = [], col = [];
  for (let i = 0; i < SEG; i++) {
    const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2;
    const quad = [point(r0, a, y0), point(r1, a, y1), point(r1, b, y1), point(r0, b, y0)];
    [[0, 2, 1], [0, 3, 2]].forEach(face => {
      const c = shade * (.86 + random() * .28);
      face.forEach(k => { pos.push(quad[k].x, quad[k].y, quad[k].z); col.push(c, c, c); });
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const rock = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
const edge = new THREE.LineBasicMaterial({transparent: true, opacity: .4});
const pit = new THREE.Group();
scene.add(pit);
pit.add(new THREE.Mesh(ring(.01, 0, radius(0), 0, .75), rock));
for (let i = 0; i < LEVELS; i++) {
  pit.add(new THREE.Mesh(ring(radius(i), i * H, radius(i), (i + 1) * H, .72), rock));
  pit.add(new THREE.Mesh(ring(radius(i), (i + 1) * H, radius(i + 1), (i + 1) * H, 1.05), rock));
  const lip = [];
  for (let k = 0; k <= SEG; k++) lip.push(point(radius(i), k / SEG * Math.PI * 2, (i + 1) * H + .02));
  pit.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lip), edge));
}
/* плато делим на узкие кольца: на длинных гранях разная яркость выглядела бы лучами */
for (let i = 0; i < 16; i++) {
  const r = radius(LEVELS) + i * 2.4;
  pit.add(new THREE.Mesh(ring(r, LEVELS * H, r + 2.4, LEVELS * H, .9), rock));
}

/* Маршрут от дна к бровке */
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mid = level => level === 0 ? radius(0) * .7 : (radius(level - 1) + radius(level)) / 2;
function onRoute(t) {
  const level = t * LEVELS, i = Math.min(LEVELS - 1, Math.floor(level)), s = smooth((level - i - .62) / .38);
  return point(mid(i) + (mid(i + 1) - mid(i)) * s, 1.1 + t * Math.PI * 4.3, (i + s) * H + .22);
}
const route = new THREE.CatmullRomCurve3(Array.from({length: 320}, (_, i) => onRoute(i / 319)));
const glow = new THREE.MeshBasicMaterial({fog: false});
const track = new THREE.Mesh(new THREE.TubeGeometry(route, 640, .11, 6), glow);
const ghost = new THREE.Mesh(new THREE.TubeGeometry(route, 320, .045, 5),
  new THREE.MeshBasicMaterial({transparent: true, opacity: .35}));
pit.add(track, ghost);
const trackTotal = track.geometry.index.count;

const beacons = Array.from({length: LEVELS}, (_, i) => {
  const t = (i + .45) / LEVELS, group = new THREE.Group();
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(.36), new THREE.MeshBasicMaterial({fog: false}));
  const halo = new THREE.Mesh(new THREE.RingGeometry(.55, .66, 32),
    new THREE.MeshBasicMaterial({transparent: true, side: THREE.DoubleSide, depthWrite: false}));
  head.position.y = 1;
  halo.rotation.x = -Math.PI / 2;
  group.add(head, halo);
  group.position.copy(onRoute(t));
  pit.add(group);
  return {t, head, halo};
});

/* Самосвалы на уступах */
const body = new THREE.MeshLambertMaterial(), lamp = new THREE.MeshBasicMaterial();
const trucks = [1, 3, 4, 6, 7].map((level, n) => {
  const truck = new THREE.Group();
  const cab = new THREE.Mesh(new THREE.BoxGeometry(.28, .3, .34), lamp);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(.55, .3, .42), body);
  cab.position.set(.42, .02, 0);
  truck.add(cab, bed);
  pit.add(truck);
  return {truck, level, phase: n * 1.7, speed: (n % 2 ? -1 : 1) * (.05 + n * .006)};
});

/* Пыль в воздухе */
const dustAt = [];
for (let i = 0; i < (small ? 260 : 600); i++) dustAt.push((random() - .5) * 46, random() * 18, (random() - .5) * 40);
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dustAt, 3));
const dustMaterial = new THREE.PointsMaterial({size: .09, transparent: true, opacity: .55});
const dust = new THREE.Points(dustGeometry, dustMaterial);
scene.add(dust);

function paint() {
  const light = root.dataset.theme === 'light';
  const set = (material, hex) => material.color.set(hex);
  scene.fog.color.set(light ? 0xf8f5ef : 0x101a24);
  set(rock, light ? 0xd9ccb6 : 0x3a536a);
  set(edge, light ? 0x91451b : 0xf4b572);
  set(glow, light ? 0xb0551f : 0xffb968);
  set(ghost.material, light ? 0x91451b : 0xffca8d);
  set(body, light ? 0x6f5d4a : 0x8fa6b8);
  set(lamp, light ? 0xb0551f : 0xffca8d);
  set(dustMaterial, light ? 0x9a7b5c : 0xffd9ae);
  beacons.forEach(b => { set(b.head.material, light ? 0xb0551f : 0xffd29b); set(b.halo.material, light ? 0x91451b : 0xffca8d); });
  hemi.intensity = light ? .72 : .75;
  sun.intensity = light ? .38 : 1;
}

let target = 0, progress = 0, pointerX = 0, pointerY = 0, leanX = 0, leanY = 0, width = 0, height = 0;
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  target = max > 0 ? scrollY / max : 0;
  canvas.style.opacity = String(1 - .45 * smooth(scrollY / (innerHeight * .8)));
  if (still.matches) { progress = target; draw(0); }
}
function resize() {
  /* на телефоне адресная строка меняет высоту при прокрутке — из-за неё сцену не пересобираем */
  if (innerWidth === width && Math.abs(innerHeight - height) < 140) return;
  width = innerWidth; height = innerHeight;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.fov = width < height ? 52 : 38;
  camera.updateProjectionMatrix();
  draw(0);
}
function draw(time) {
  const t = time / 1000, arc = Math.sin(Math.PI * progress);
  const azimuth = 2.35 + progress * 3.4 + (still.matches ? 0 : Math.sin(t * .11) * .22) + leanX * .18;
  const distance = 38 - 11 * arc;
  camera.position.set(Math.cos(azimuth) * distance, 27 - 9 * arc + leanY * 3, Math.sin(azimuth) * distance);
  camera.lookAt(0, 4.2 + progress * 3, 0);
  camera.updateMatrixWorld();
  /* маршрут: часть пройдена сразу, остальное открывается при прокрутке и «идёт» само */
  const done = Math.min(1, .3 + progress * .9 + (still.matches ? 0 : .03 * Math.sin(t * .8)));
  track.geometry.setDrawRange(0, Math.floor(trackTotal * done / 36) * 36);
  beacons.forEach((b, i) => {
    const on = b.t <= done, pulse = still.matches ? 0 : Math.sin(t * 2.2 - i * .7);
    b.head.scale.setScalar(on ? 1 + pulse * .12 : .55);
    b.head.position.y = 1 + pulse * .15;
    b.head.rotation.y = t * .9 + i;
    b.halo.scale.setScalar(on ? 1.15 + pulse * .3 : .7);
    b.halo.material.opacity = on ? .75 - pulse * .25 : .2;
  });
  trucks.forEach(({truck, level, phase, speed}) => {
    const a = phase + t * speed, at = point(mid(level) + .35, a, level * H + .2);
    const next = point(mid(level) + .35, a + Math.sign(speed) * .02, level * H + .2);
    truck.position.copy(at);
    truck.rotation.y = -Math.atan2(next.z - at.z, next.x - at.x);
  });
  dust.rotation.y = t * .015;
  dust.position.y = Math.sin(t * .25) * .5;
  renderer.render(scene, camera);
}
let last = 0;
function frame(time) {
  if (still.matches) return;
  requestAnimationFrame(frame);
  if (time - last < 1000 / 45) return;
  last = time;
  progress += (target - progress) * .07;
  leanX += (pointerX - leanX) * .05;
  leanY += (pointerY - leanY) * .05;
  draw(time);
}

addEventListener('scroll', onScroll, {passive: true});
addEventListener('resize', resize);
addEventListener('pointermove', e => { pointerX = e.clientX / innerWidth - .5; pointerY = e.clientY / innerHeight - .5; }, {passive: true});
new MutationObserver(() => { paint(); draw(last); }).observe(root, {attributes: true, attributeFilter: ['data-theme']});
canvas.addEventListener('webglcontextlost', () => { root.classList.remove('gl'); canvas.remove(); });
still.addEventListener('change', () => { if (!still.matches) requestAnimationFrame(frame); else draw(0); });
paint();
resize();
onScroll();
requestAnimationFrame(frame);
})();
