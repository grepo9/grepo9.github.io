import { PHOTOS } from './data/photos.js';
import { MAP, CALIFORNIA } from './data/map.js';
import { showContact } from './contact.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const gallery = $('.gallery'), map = $('.map'), viewer = $('.viewer');
const phone = matchMedia('(max-width: 700px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const RAIL = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rail'));
const regions = {
  asia: {
    ...MAP, overview: { x: 63, y: 16 },
    labels: [
      { name: 'South Korea', lat: 36.1, lon: 127.9 },
      { name: 'Japan', lat: 39.1, lon: 140.85 },
    ],
  },
  california: {
    ...CALIFORNIA, overview: { x: 0, y: 0 },
    labels: [{ name: 'United States', lat: 37.7, lon: -117.8 }],
  },
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

const collection = document.body.dataset.collection;
const shown = PHOTOS.filter(photo => photo.collection === collection);
let index = 0;         // the photo in view
let panels = [], points = [], pins = [], dots = [];

/* ---------- gallery ---------- */
function filename(photo) {
  return photo.src.split('/').pop().split('.')[0];
}
function panel(photo, i) {
  const s = document.createElement('section');
  s.className = 'panel';
  s.innerHTML = `
    <div class="photo">
      <button type="button"><img></button>
      <div class="caption"><h2></h2><p class="native"></p><p class="where"></p></div>
      <img class="seal" src="/seals/seal-full-name.svg" alt="">
    </div>`;
  $('.photo', s).style.setProperty('--ratio', photo.width / photo.height);
  const img = $('button img', s);
  Object.assign(img, { alt: photo.alt, width: photo.width, height: photo.height, loading: i < 2 ? 'eager' : 'lazy' });
  const file = filename(photo);
  const large = photo.preview || photo.src;
  const mobileWidth = photo.mobileWidth || 960;
  const displayWidth = photo.displayWidth || photo.width;
  img.srcset = `/img/mobile/${file}.webp ${mobileWidth}w, ${large} ${displayWidth}w`;
  if (i === 0) img.fetchPriority = 'high';
  img.sizes = '(max-width: 700px) 100vw, calc(100vw - ' + RAIL + 'px)';
  img.src = large;
  const open = $('button', s);
  open.setAttribute('aria-label', `Open ${photo.title || photo.name || photo.alt} full screen`);
  open.addEventListener('click', () => openViewer(i, open));
  if (photo.name) fillCaption($('.caption', s), photo);
  else $('.caption', s).remove();
  return s;
}
function side(cls, label, d) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `side ${cls}`;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', () => move(d));
  return b;
}
function show() {
  const trip = document.createElement('div'), stops = document.createElement('div'), stage = document.createElement('div');
  trip.className = 'trip'; stops.className = 'stops'; stage.className = 'stage';
  trip.style.setProperty('--count', shown.length);
  stops.append(...shown.map(() => document.createElement('div')));
  panels = shown.map(panel);
  stage.append(...panels, side('back', 'Previous photograph', -1), side('next', 'Next photograph', 1));
  trip.append(stops, stage);
  gallery.replaceChildren(trip);
  if (map) map.hidden = false;
  arrive(0);
}
function tabs() {
  const color = $('.bar a[href="/"]');
  const contact = $('[data-collection="contact"]');
  const m = $('[data-map]');
  m.setAttribute('aria-expanded', mapOpen);
  const active = mapOpen ? m : gallery.hidden ? contact : color;
  for (const control of [color, m, contact]) {
    if (control === active) control.setAttribute('aria-current', 'page');
    else control.removeAttribute('aria-current');
  }
}
function setContact(open) {
  if (open && mapOpen) toggleMap(false, false);
  gallery.hidden = map.hidden = open;
  showContact(open);
  document.title = open ? 'Contact | Grant Chiu' : 'Color | Grant Chiu';
  if (open) {
    clearTimeout(resting);
    document.body.classList.remove('still');
    opened = 0;
    picked = -1;
    mapKey = '';
  } else {
    gallery.scrollTop = 0;
    pos = speed = 0;
    tripKey = '';
    arrive(0);
    drawMap(regionOf(shown[0]));
    travel(0);
    paintMap(0);
  }
  tabs();
}
function arrive(i) {
  index = i;
  document.body.style.backgroundColor = shown[i].tone;
  if (!map) return;
  $('.ring').setAttribute('aria-label', 'Open the map. You are at ' + shown[i].name + ', ' + shown[i].place);
  captionMap(i);
}
function locate() {
  let i;
  if (!phone.matches) i = Math.min(shown.length - 1, Math.round(gallery.scrollTop / gallery.clientHeight));
  else {
    const line = gallery.getBoundingClientRect().top + gallery.clientHeight * 0.45;
    i = Math.max(0, panels.findIndex((p) => p.getBoundingClientRect().bottom > line));
  }
  if (i !== index && picked < 0) arrive(i);
}
gallery.addEventListener('scroll', () => { stir(); locate(); }, { passive: true });

/* ---------- the sideways glide (desktop) ----------
   The gallery scrolls vertically and snaps, so wheels, trackpads and keys all work.
   The photos sit in a sticky stage and glide sideways toward the current stop. */
let pos = 0, speed = 0, tripKey = '';
const STIFF = 5.2;     // lower is slower; the spring never overshoots
function move(d) {
  if (mapOpen || !viewer.hidden || phone.matches) return;
  const h = gallery.clientHeight;
  gallery.scrollTo({ top: (Math.round(gallery.scrollTop / h) + d) * h, behavior: calm.matches ? 'auto' : 'smooth' });
}
function travel(dt) {
  const wide = !phone.matches, W = innerWidth, H = gallery.clientHeight, n = shown.length;
  if (wide) {
    const to = Math.round(gallery.scrollTop / H);
    if (calm.matches) { pos = to; speed = 0; }
    else for (let left = dt / 1000; left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      speed += (STIFF * STIFF * (to - pos) - 2 * STIFF * speed) * h;
      pos += speed * h;
    }
    if (Math.abs(to - pos) < 0.0006 && Math.abs(speed) < 0.004) { pos = to; speed = 0; }
  }
  const key = [wide, W, H, pos].join();
  if (key === tripKey) return;
  tripKey = key;
  if (!wide) { panels.forEach((p) => { p.style.transform = p.style.visibility = ''; }); return; }
  const w = (i) => Math.min(W - RAIL, (H * shown[i].width) / shown[i].height), centre = (W + RAIL) / 2;
  const X = [0]; // each neighbour waits just outside the window, no further
  for (let i = 1; i < n; i++) X[i] = X[i - 1] + Math.max(centre + w(i - 1) / 2, W - centre + w(i) / 2);
  const k = Math.max(0, Math.min(n - 2, Math.floor(pos))), at = n > 1 ? lerp(X[k], X[k + 1], pos - k) : 0;
  panels.forEach((p, i) => {
    const mid = centre + X[i] - at;
    p.style.transform = `translateX(${X[i] - at}px)`;
    p.style.visibility = mid - w(i) / 2 >= W - 0.5 || mid + w(i) / 2 <= 0.5 ? 'hidden' : '';
  });
  const now = Math.max(0, Math.min(n - 1, Math.round(pos))), back = $('.side.back'), next = $('.side.next');
  back.style.width = `${Math.max(0, centre - w(now) / 2)}px`; back.style.visibility = now > 0 ? '' : 'hidden';
  next.style.width = `${Math.max(40, W - centre - w(now) / 2)}px`; next.style.visibility = now < n - 1 ? '' : 'hidden';
}
let held = false, letGo; // a sideways swipe moves one photo
gallery.addEventListener('wheel', (e) => {
  if (phone.matches || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  clearTimeout(letGo);
  letGo = setTimeout(() => { held = false; }, 140);
  if (!held && Math.abs(e.deltaX) > 6) { held = true; move(Math.sign(e.deltaX)); }
}, { passive: false });
gallery.addEventListener('keydown', (e) => {
  if (phone.matches || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  e.preventDefault();
  move(e.key === 'ArrowRight' ? 1 : -1);
});

/* ---------- minimap and full map ---------- */
const merc = (lat) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const regionOf = photo => photo.lon < 0 ? 'california' : 'asia';
function point({ lat, lon }) {
  const { origin, k } = regions[region];
  return [(lon - origin.lon) * k, -(merc(lat) - merc(origin.lat)) * k];
}
let region, groups = [], activeGroup, countryLabels = [];
const groupFor = photo => photo.group || photo.name;
let mapOpen = false;
let opened = 0;        // 0 minimap, 1 full map
let camera = [0, 0];   // the place at the centre of the minimap
let picked = -1;       // photo chosen on the map, while it grows into place
let mapKey = '', mapOpener;
let returnFocus = null; // the minimap is hidden until the map has closed, so focus goes back then

function fillCaption(target, photo) {
  $('h2, .name', target).textContent = photo.name;
  const native = $('.native', target);
  native.hidden = !photo.native;
  native.textContent = photo.native || '';
  native.lang = photo.lang || '';
  $('.where', target).textContent = photo.place;
}
function captionMap(i) {
  fillCaption($('.map-caption'), shown[i]);
}
function pinSource(photo) {
  return '/img/pins/' + filename(photo) + '.webp';
}
function thumbnail(photo) {
  const image = new Image();
  image.alt = '';
  image.src = pinSource(photo);
  return image;
}
// Match the tile camera to the existing gallery projection and its moving center.
let basemap, exploredView, syncing = false;
function initBasemap() {
  if (!window.maplibregl) return;
  basemap = new maplibregl.Map({
    container: 'basemap',
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxZoom: 13,
    attributionControl: false,
    fadeDuration: 0,
    renderWorldCopies: true,
    center: [126.977, 37.5826],
    zoom: 3.2,
    style: {
      version: 8,
      sources: { world: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
      layers: [
        { id: 'land', type: 'background', paint: { 'background-color': '#3a4243' } },
        { id: 'water', type: 'fill', source: 'world', 'source-layer': 'water',
          paint: { 'fill-color': '#0d1719', 'fill-outline-color': '#788281' } },
        { id: 'countries', type: 'line', source: 'world', 'source-layer': 'boundary',
          filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
          paint: { 'line-color': '#9aa6a4', 'line-width': 0.8, 'line-opacity': 0.55 } },
      ],
    },
  });
  basemap.touchZoomRotate.disableRotation();
  basemap.on('move', () => {
    if (syncing || !mapOpen || opened !== 1) return;
    const center = basemap.getCenter();
    const [x, y] = point({ lat: center.lat, lon: center.lng });
    exploredView = { x, y, scale: 512 * 2 ** basemap.getZoom() / (360 * regions[region].k) };
    mapKey = '';
  });
  basemap.on('error', () => {
    $('.atlas').classList.remove('ready');
    $('.credits').hidden = $('.map-zoom').hidden = true;
  });
  basemap.on('idle', () => {
    if (!basemap.isSourceLoaded('world')) return;
    $('.atlas').classList.add('ready');
    $('.credits').hidden = $('.map-zoom').hidden = !mapOpen;
  });
}
function syncBasemap(ax, ay, cx, cy, z) {
  if (!basemap) return;
  const { origin, k } = regions[region];
  const lon = origin.lon + (cx + (innerWidth / 2 - ax) / z) / k;
  const y = merc(origin.lat) - (cy + (innerHeight / 2 - ay) / z) / k;
  const lat = Math.atan(Math.sinh(y * Math.PI / 180)) * 180 / Math.PI;
  syncing = true;
  basemap.jumpTo({ center: [lon, lat], zoom: Math.log2(360 * k * z / 512) });
  syncing = false;
}
function drawMap(name) {
  exploredView = null;
  region = name;
  const atlas = regions[region];
  $('.map-land').setAttribute('d', atlas.land);
  countryLabels.forEach(({ element }) => element.remove());
  countryLabels = Object.values(regions).flatMap(r => r.labels).map(label => {
    const element = document.createElement('span');
    element.className = 'map-country';
    element.textContent = label.name;
    element.hidden = true;
    $('.atlas').append(element);
    return { element, position: point(label) };
  });
  points = shown.map(point);
  camera = [...points[index]];
  // Keep the routes separate even when both regions are in view.
  const route = points.filter((_, i) => regionOf(shown[i]) === 'asia');
  $('.map-route').setAttribute('d', route.length > 1 ? 'M' + route.map(p => p.join(' ')).join('L') : '');
  dots = points.map(() => document.createElement('span'));
  const marker = document.createElement('span');
  marker.className = 'map-position';
  $('.dots').replaceChildren(...dots, marker);

  $$('[data-region]').forEach(b => b.setAttribute('aria-pressed', b.dataset.region === name));
  mapKey = '';
  captionMap(index);
  drawPins(false);
}

let compactPins = false;
function drawPins(compact) {
  closeChoices();
  compactPins = compact;
  groups = [];
  shown.forEach((photo, i) => {
    const name = compact && regionOf(photo) === 'asia' ? 'Asia' : groupFor(photo);
    let group = groups.find(item => item.name === name);
    if (!group) {
      group = { name, indices: [] };
      groups.push(group);
    }
    group.indices.push(i);
  });
  pins = groups.map(group => {
    const i = group.indices[0];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pin';
    b.append(thumbnail(shown[i]));
    if (group.indices.length > 1) {
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = group.indices.length;
      b.append(count);
      b.setAttribute('aria-label', group.name + ', ' + group.indices.length + ' photos');
      b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', () => showChoices(group, b));
    } else {
      b.setAttribute('aria-label', 'Go to ' + shown[i].name + ', ' + shown[i].place);
      b.addEventListener('click', () => choose(i));
    }
    ['pointerenter', 'focus'].forEach(t => b.addEventListener(t, () => captionMap(i)));
    ['pointerleave', 'blur'].forEach(t => b.addEventListener(t, () => captionMap(index)));
    return b;
  });
  $('.pins').replaceChildren(...pins);
}
function closeChoices(refocus = false) {
  if (!activeGroup) return;
  $('.choices').hidden = true;
  activeGroup.setAttribute('aria-expanded', 'false');
  if (refocus) activeGroup.focus({ preventScroll: true });
  activeGroup = null;
}
function showChoices(group, pin) {
  if (activeGroup === pin) return closeChoices(true);
  closeChoices();
  activeGroup = pin;
  pin.setAttribute('aria-expanded', 'true');
  const choices = $('.choices');
  choices.replaceChildren(...group.indices.map(i => {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(thumbnail(shown[i]), shown[i].title || shown[i].name);
    b.addEventListener('click', () => choose(i));
    return b;
  }));
  choices.classList.toggle('many', group.indices.length > 3);
  choices.hidden = false;
  $('button', choices).focus({ preventScroll: true });
}
function toggleMap(open, refocus = true) {
  if (open === mapOpen) return;
  if (open && gallery.hidden) {
    history.replaceState(null, '', '/');
    setContact(false);
  }
  closeChoices();
  mapOpen = open;
  if (!open) basemap?.stop();
  if (open) {
    clearTimeout(resting);
    picked = -1;
    captionMap(index);
  }
  gallery.inert = open;
  $('.map-close').hidden = $('.map-caption').hidden = $('.regions').hidden = !open;
  document.body.classList.remove('still');
  tabs();
  if (open) $('.map-close').focus({ preventScroll: true });
  returnFocus = !open && refocus ? mapOpener : null;
}
function choose(i) {
  if (!mapOpen) return;
  // A distant slide may still be outside the browser's lazy-loading range.
  $('button img', panels[i]).loading = 'eager';
  gallery.style.scrollSnapType = 'none';
  if (phone.matches) gallery.scrollTop += panels[i].getBoundingClientRect().top - gallery.getBoundingClientRect().top;
  else gallery.scrollTop = i * gallery.clientHeight;
  gallery.style.scrollSnapType = '';
  picked = i; camera = [...points[i]]; pos = i; speed = 0; tripKey = '';
  travel(16);
  arrive(i);
  toggleMap(false, false);
  $('button', panels[i]).focus({ preventScroll: true });
}
// Follow the same progress as the photos, including between stops.
function scrollPosition() {
  if (!phone.matches) return pos;
  if (picked >= 0) return picked;
  const top = gallery.scrollTop;
  const max = gallery.scrollHeight - gallery.clientHeight;
  if (top >= max) return panels.length - 1;
  const next = panels.findIndex(panel => panel.offsetTop > top);
  if (next < 1) return 0;
  const start = panels[next - 1].offsetTop;
  return next - 1 + clamp((top - start) / (panels[next].offsetTop - start));
}
function paintMap(dt) {
  const W = innerWidth, H = innerHeight, small = phone.matches, goal = mapOpen ? 1 : 0;
  opened = calm.matches ? goal : clamp(opened + Math.sign(goal - opened) * Math.min(dt / 950, Math.abs(goal - opened)));
  if (!mapOpen && opened === 0) {
    const progress = scrollPosition();
    const current = Math.round(progress);
    const nextRegion = regionOf(shown[current]);
    if (region !== nextRegion) drawMap(nextRegion);
    const start = regionOf(shown[Math.floor(progress)]) === region ? points[Math.floor(progress)] : points[current];
    const end = regionOf(shown[Math.ceil(progress)]) === region ? points[Math.ceil(progress)] : points[current];
    const fraction = progress - Math.floor(progress);
    camera = [lerp(start[0], end[0], fraction), lerp(start[1], end[1], fraction)];
  }
  const key = [W, H, small, opened, camera, index, picked].join();
  if (key === mapKey) return;
  mapKey = key;

  const t = ease(opened), r0 = small ? 42 : 56, mx = W - (small ? 12 : 18) - r0, my = (small ? 10 : 18) + r0;
  const r = lerp(r0, Math.hypot(mx, H - my) + 4, t), atlas = $('.atlas');
  atlas.style.clipPath = t === 1 ? 'none' : `circle(${r}px at ${mx}px ${my}px)`;
  atlas.style.background = `rgba(${lerp(9, 13, t)}, ${lerp(16, 23, t)}, ${lerp(18, 25, t)}, ${lerp(0.8, 1, clamp(t * 5))})`;
  atlas.style.pointerEvents = goal ? 'auto' : 'none';
  const near = r0 / 44, whole = exploredView?.scale || Math.min(W / (small ? 196 : 205), H / 170), z = near * (whole / near) ** t;
  const ax = lerp(mx, W / 2, t), ay = lerp(my, H * (small || exploredView ? 0.5 : 0.55), t);
  const overview = exploredView || regions[region].overview;
  const compact = t === 1 && z * regions[region].k < (small ? 11 : 18);
  if (mapOpen && compact !== compactPins) drawPins(compact);
  const world = 360 * regions[region].k;
  const nearest = (x, center) => x + Math.round((center - x) / world) * world;
  const cx = lerp(nearest(camera[0], overview.x), overview.x, t), cy = lerp(camera[1], overview.y, t);
  const screenX = x => ax + (nearest(x, cx) - cx) * z;
  if (!exploredView || t < 1) syncBasemap(ax, ay, cx, cy, z);
  $('.credits').hidden = $('.map-zoom').hidden = !mapOpen || !atlas.classList.contains('ready');
  $('.atlas g').setAttribute('transform', `translate(${ax} ${ay}) scale(${z}) translate(${-cx} ${-cy})`);
  $('.map-route').setAttribute('transform', `translate(${nearest(points[0][0], cx) - points[0][0]} 0)`);
  for (const { element, position: [x, y] } of countryLabels) {
    element.hidden = t < 0.8 || compact;
    if (element.hidden) continue;
    element.style.opacity = clamp((t - 0.8) / 0.2);
    element.style.left = `${screenX(x)}px`;
    element.style.top = `${ay + (y - cy) * z}px`;
  }

  // the chosen photo grows from its pin into its place; the corner stays clear for the minimap
  const flying = picked >= 0 && !goal && t > 0, c = r0 + 4;
  $('.pins').style.clipPath = flying ? `path(evenodd, "M0 0H${W}V${H}H0Z M${mx - c} ${my}a${c} ${c} 0 1 0 ${2 * c} 0a${c} ${c} 0 1 0 ${-2 * c} 0Z")` : 'none';
  const marker = $('.map-position');
  marker.style.opacity = 1 - t;
  marker.style.transform = `translate(${mx - 3.5}px, ${my - 3.5}px)`;
  let dotIndex = 0;
  shown.forEach((photo, i) => {
    const here = i === index, x = screenX(points[i][0]), y = ay + (points[i][1] - cy) * z;
    const size = lerp(here ? 7 : 5, here ? 11 : 8, t);
    Object.assign(dots[dotIndex++].style, {
      width: `${size}px`, height: `${size}px`,
      background: here ? '#e0633f' : '#e9eeed',
      boxShadow: here ? '0 0 0 4px rgb(224 99 63 / .28)' : 'none',
      opacity: here ? t : 1,
      transform: `translate(${x - size / 2}px, ${y - size / 2}px)`,
    });
  });
  groups.forEach((group, slot) => {
    const fly = flying && group.indices.includes(picked);
    const i = fly ? picked : group.indices[0];
    const photo = shown[i], here = group.indices.includes(index);
    const anchor = points[group.indices[0]];
    const x = screenX(anchor[0]), y = ay + (anchor[1] - cy) * z;
    const pin = pins[slot];
    const count = $('.count', pin);
    if (count) count.hidden = fly;
    const source = fly ? photo.preview || photo.src : pinSource(photo);
    if (pin.firstChild.getAttribute('src') !== source) pin.firstChild.src = source;
    const f = (small ? 40 : 78) / Math.max(photo.width, photo.height);
    let w = photo.width * f, h = photo.height * f, left = x - w / 2, top = y - 11 - h;
    let s = ease((r - Math.hypot(x - mx, y - my)) / (small ? 90 : 220)) * ease(t * 1.6);
    if (!fly && (x + w / 2 < 0 || x - w / 2 > W || y < 0 || y - h > H)) s = 0;
    if (fly) {
      const to = $('button img', panels[i]).getBoundingClientRect(), g = 1 - t;
      left = lerp(left, to.left, g); top = lerp(top, to.top, g); w = lerp(w, to.width, g); h = lerp(h, to.height, g); s = 1;
    }
    Object.assign(pin.style, { width: `${w}px`, height: `${h}px`, zIndex: fly ? 40 : here ? 20 : 10, transform: `translate(${left}px, ${top}px) scale(${s})`, visibility: s < 0.02 || (!goal && t === 0) ? 'hidden' : 'visible', pointerEvents: goal ? 'auto' : 'none', boxShadow: fly ? 'none' : here ? '0 0 0 2px #e0633f' : '' });
  });
  Object.assign($('.ring').style, { width: `${2 * r0}px`, height: `${2 * r0}px`, transform: `translate(${mx - r0}px, ${my - r0}px)`, visibility: t === 0 ? 'visible' : 'hidden' });
  if (t === 0) {
    exploredView = null;
    picked = -1;
    returnFocus?.focus({ preventScroll: true });
    returnFocus = null;
  }
}
function bindMap() {
  $('[data-collection="contact"]').addEventListener('click', () => {
    if (gallery.hidden) return;
    history.pushState(null, '', '/contact/');
    setContact(true);
  });
  addEventListener('popstate', () => {
    const contact = location.pathname === '/contact/';
    if (gallery.hidden !== contact) setContact(contact);
  });
  $('.ring').addEventListener('click', (e) => { mapOpener = e.currentTarget; toggleMap(true); });
  $('[data-map]').addEventListener('click', (e) => { mapOpener = e.currentTarget; toggleMap(!mapOpen); });
  $('.map-close').addEventListener('click', () => toggleMap(false));
  $('.atlas').addEventListener('click', () => closeChoices());
  $$('[data-zoom]').forEach(button => button.addEventListener('click', () => {
    closeChoices();
    basemap.zoomTo(basemap.getZoom() + Number(button.dataset.zoom), { duration: calm.matches ? 0 : 250 });
  }));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !mapOpen || !viewer.hidden) return;
    if (activeGroup) closeChoices(true);
    else toggleMap(false);
  });
  $$('[data-region]').forEach(b => b.addEventListener('click', () => {
    basemap?.stop();
    closeChoices();
    drawMap(b.dataset.region);
  }));
  if (location.hash === '#map') {
    mapOpener = $('[data-map]');
    toggleMap(true);
  }
}

/* ---------- one loop draws both; it does nothing when nothing has changed ---------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(50, now - last || 16);
  last = now;
  if (gallery.hidden) return;
  travel(dt);
  if (map) paintMap(dt);
}

/* ---------- captions fade when the mouse rests (desktop, mouse only) ---------- */
let mouse = false, resting;
function stir(e) {
  if (e?.pointerType) mouse = e.pointerType === 'mouse';
  document.body.classList.remove('still');
  clearTimeout(resting);
  if (!mouse || phone.matches || mapOpen || gallery.hidden) return;
  resting = setTimeout(() => {
    if (!$('.bar :focus-visible, .gallery :focus-visible')) document.body.classList.add('still');
  }, 2800);
}
['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((t) => addEventListener(t, stir, { passive: true }));

/* ---------- full-screen viewer ---------- */
let at = 0, opener, restingUi, wentFull = false;
function paint() {
  const img = $('img', viewer);
  img.src = shown[at].preview || shown[at].src;
  img.alt = shown[at].alt;
}
function wake() {
  viewer.classList.remove('resting');
  clearTimeout(restingUi);
  if (!phone.matches) restingUi = setTimeout(() => viewer.classList.add('resting'), 2600);
}
function openViewer(i, from) {
  at = i; opener = from;
  gallery.inert = true;
  viewer.classList.remove('turned');
  viewer.hidden = false;
  paint(); wake();
  viewer.focus({ preventScroll: true });
  if (!phone.matches && viewer.requestFullscreen) viewer.requestFullscreen().then(() => { wentFull = true; }, () => {});
}
function closeViewer() {
  if (viewer.hidden) return;
  clearTimeout(restingUi);
  viewer.hidden = true;
  gallery.inert = false;
  wentFull = false;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  opener?.focus({ preventScroll: true });
}
const step = (d) => { at = (at + d + shown.length) % shown.length; paint(); wake(); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && wentFull) closeViewer(); });
viewer.addEventListener('pointermove', wake);
viewer.addEventListener('pointerdown', wake);
viewer.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'prev') step(-1);
  if (act === 'next') step(1);
  if (act === 'turn') viewer.classList.toggle('turned');
  if (act === 'close') closeViewer();
});
viewer.addEventListener('keydown', (e) => {
  wake();
  if (e.key === 'Escape') closeViewer();
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  if (e.key === 'Tab') { // keep focus inside
    const b = [...viewer.querySelectorAll('button')].filter((x) => x.offsetParent);
    const i = b.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); }
  }
});

show();
if (map) {
  try {
    initBasemap();
  } catch (error) {
    console.warn('Using the original map because WebGL is unavailable.', error);
  }
  drawMap(regionOf(shown[index]));
  bindMap();
}
requestAnimationFrame(frame);
