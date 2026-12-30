import { PHOTOS } from './data/photos.js';
import { MAP, CALIFORNIA } from './data/map.js';

const $ = (s, root = document) => root.querySelector(s);
const gallery = $('.gallery'), map = $('.map'), viewer = $('.viewer');
const phone = matchMedia('(max-width: 700px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const shown = PHOTOS.filter(photo => photo.collection === document.body.dataset.collection);
let index = 0;       // the photo in view

/* ---------- minimap ---------- */
const merc = (lat) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
function regionFor({ lat, lon }) {
  return [MAP, CALIFORNIA].find(({ box: [west, south, east, north] }) =>
    lon >= west && lon <= east && lat >= south && lat <= north);
}
function point({ lat, lon }, region) {
  return [(lon - region.origin.lon) * region.k, -(merc(lat) - merc(region.origin.lat)) * region.k];
}
let activeRegion;

function drawRoute(region) {
  const pts = shown.filter(photo => regionFor(photo) === region).map(photo => point(photo, region));
  $('.map-land').setAttribute('d', region.land);
  $('.map-stops').innerHTML = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('');
  let d = '';
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    if (Math.hypot(bx - ax, by - ay) < 1) continue; // same place: no line
    d += `M${ax} ${ay}Q${(ax + bx) / 2} ${(ay + by) / 2 - Math.hypot(bx - ax, by - ay) * 0.2} ${bx} ${by}`;
  }
  $('.map-trail').setAttribute('d', d);
}
let landing;
function moveMap(photo, glide) {
  clearTimeout(landing);
  const region = regionFor(photo);
  map.toggleAttribute('hidden', !region);
  if (!region) return;
  if (activeRegion !== region) {
    activeRegion = region;
    drawRoute(region);
    glide = false;
  }
  const [x, y] = point(photo, region);
  const pan = $('.map-pan');
  pan.style.transition = glide ? '' : 'none';
  pan.style.transform = `translate(${-x}px, ${-y}px)`;
  map.setAttribute('aria-label', `Map showing ${photo.name}, ${photo.place}`);
  if (glide && !calm.matches) {
    $('.map-zoom').style.transform = 'scale(.5)'; // pull back, glide, settle in
    landing = setTimeout(() => { $('.map-zoom').style.transform = 'scale(1)'; }, 750);
  } else $('.map-zoom').style.transform = 'scale(1)';
}

/* ---------- gallery ---------- */
function panel(photo, i) {
  const s = document.createElement('section');
  s.className = 'panel';
  s.innerHTML = `
    <div class="photo">
      <button type="button">
        <img class="image" decoding="async">
        <img class="seal" src="/seals/seal-full-name.svg" alt="">
      </button>
      <div class="caption"><h2></h2><p class="native"></p><p class="where"></p></div>
    </div>`;
  $('.photo', s).style.setProperty('--ratio', photo.width / photo.height);
  const img = $('.image', s);
  Object.assign(img, { alt: photo.alt, width: photo.width, height: photo.height, loading: i ? 'lazy' : 'eager' });
  img.src = photo.preview || photo.src;
  const open = $('button', s);
  open.setAttribute('aria-label', `Open ${photo.name || photo.alt} full screen`);
  open.addEventListener('click', () => openViewer(i, open));
  const caption = $('.caption', s);
  if (!photo.name) {
    caption.remove();
  } else {
    $('h2', s).textContent = photo.name;
    const native = $('.native', s);
    if (photo.native) {
      native.textContent = photo.native;
      native.lang = photo.lang;
    } else native.remove();
    $('.where', s).textContent = photo.place || '';
  }
  return s;
}
function arrive(i, glide = true) {
  index = i;
  document.body.style.backgroundColor = shown[i].tone;
  moveMap(shown[i], glide);
}
gallery.addEventListener('scroll', () => {
  stir();
  const line = gallery.getBoundingClientRect().top + gallery.clientHeight * 0.45;
  const i = [...gallery.children].findIndex((p) => p.getBoundingClientRect().bottom > line);
  if (i >= 0 && i !== index) arrive(i);
}, { passive: true });
/* ---------- text rests when the mouse does (desktop, mouse only) ---------- */
let mouse = false, resting;
function stir(e) {
  if (e?.pointerType) mouse = e.pointerType === 'mouse';
  document.body.classList.remove('still');
  clearTimeout(resting);
  if (!mouse || phone.matches) return;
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

gallery.replaceChildren(...shown.map(panel));
arrive(0, false);
