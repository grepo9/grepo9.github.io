/* Contact: a light in the dark. A warm glow follows the mouse, finger or keyboard focus.
   Two copies of the text sit on top of each other: a dim one you can use, and a lit one masked to the glow. */
import { CONTACT } from './data/contact.js';

const page = document.querySelector('.contact');
export const showContact = page ? setupContact() : null;

function setupContact() {
  const $ = (s) => page.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const email = $('button.email'), insta = $('a.instagram');
  const address = CONTACT.email;
  const handle = `@${CONTACT.instagram}`;
  email.setAttribute('aria-label', `Copy email address ${address}`);
  insta.setAttribute('aria-label', `Instagram ${handle}`);

  page.querySelectorAll('.email .big').forEach((e) => { e.textContent = address; });
  page.querySelectorAll('.instagram .big').forEach((e) => { e.textContent = handle; });
  insta.href = `https://www.instagram.com/${encodeURIComponent(CONTACT.instagram)}/`;

  /* the glow */
  let now = null, to = null, raf = 0, last = 0;
  function place([x, y]) {
    page.style.setProperty('--x', `${x}%`);
    page.style.setProperty('--y', `${y}%`);
  }
  function aim(clientX, clientY) {
    const b = page.getBoundingClientRect();
    to = [((clientX - b.left) / b.width) * 100, ((clientY - b.top) / b.height) * 100];
    if (calm.matches) { now = to; place(now); return; }
    if (!now) { const s = getComputedStyle(page); now = ['--x', '--y'].map((v) => parseFloat(s.getPropertyValue(v))); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(glide); }
  }
  function glide(t) {
    const step = 1 - Math.exp(-Math.min(50, Math.max(0, t - last)) / 130);   // higher than 130 trails further behind
    last = t;
    now = now.map((v, i) => v + (to[i] - v) * step);
    place(now);
    raf = Math.hypot(now[0] - to[0], now[1] - to[1]) < 0.05 ? 0 : requestAnimationFrame(glide);
  }
  ['pointermove', 'pointerdown'].forEach((t) => page.addEventListener(t, (e) => aim(e.clientX, e.clientY)));
  [email, insta].forEach((el) => el.addEventListener('focus', () => {
    if (!el.matches(':focus-visible')) return;
    const r = el.getBoundingClientRect();
    aim(r.left + r.width / 2, r.top + r.height / 2);
  }));

  /* click the email to copy it */
  let timer;
  function say(text) {
    page.querySelectorAll('.hint').forEach((e) => { e.textContent = text; });
    clearTimeout(timer);
    if (text) timer = setTimeout(say, 2200, '');
  }
  email.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(address); say('Copied'); }
    catch { getSelection().selectAllChildren($('button.email .big')); say('Selected'); }
  });

  /* a long address shrinks to stay on one line inside the window */
  function fit() {
    if (page.hidden) return;
    page.style.setProperty('--fit', 1);
    const room = Math.min(...[email, insta].map((el) => {
      const r = el.querySelector('.big').getBoundingClientRect();
      return (innerWidth - 18 - r.left) / r.width;
    }));
    page.style.setProperty('--fit', Math.min(1, room));
  }
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
  fit();

  function showContact(on) {
    page.hidden = !on;
    if (on) fit();
    else { cancelAnimationFrame(raf); raf = 0; }
  }
  return showContact;
}
