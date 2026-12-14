
function mediaUrl(path) {
  const key = path.replace(/^\//, '');
  return key;
}
if (new URLSearchParams(location.search).get('lang') === 'en') {
  document.documentElement.lang = 'en';
  document.querySelector('#preview-page').replaceChildren(document.querySelector('#english').content.cloneNode(true));
}

const projects = [...document.querySelectorAll('.project')];
const slides = JSON.parse(document.querySelector('#immagini-progetti').textContent, (key, value) =>
  (key === 'src' || key === 'video') ? mediaUrl(value) : value
);
const filters = document.querySelector('.filters');
const dialog = document.querySelector('#scheda');
const galleries = new Map();
const english = document.documentElement.lang === 'en';
const labels = english
  ? { open: 'Open', browse: 'Browse', image: 'Image', of: 'of', previous: 'Previous image', next: 'Next image' }
  : { open: 'Apri', browse: 'Sfoglia', image: 'Immagine', of: 'di', previous: 'Immagine precedente', next: 'Immagine successiva' };

// Keep section links usable when switching between the two editions.
function syncLanguageLinks() {
  for (const link of document.querySelectorAll('.languages a')) link.hash = location.hash;
}
syncLanguageLinks();
window.addEventListener('hashchange', syncLanguageLinks);

let selection = projects;
let currentProject;
let returnTarget;
let detailGallery;

function setFilter(filter) {
  selection = projects.filter(project => filter === 'tutti' || project.dataset.group === filter);
  for (const project of projects) {
    project.hidden = !selection.includes(project);
    if (project.hidden) project.querySelector('video')?.pause();
  }
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  const count = selection.length;
  const result = english ? (count === 1 ? 'project shown' : 'projects shown') : (count === 1 ? 'progetto visibile' : 'progetti visibili');
  document.querySelector('#conteggio').textContent = count + ' ' + result;
}
filters.hidden = false;
for (const button of filters.querySelectorAll('button')) {
  button.addEventListener('click', () => setFilter(button.dataset.filter));
}

function gallery(container, project, start, inDialog) {
  const title = project.querySelector('h3').textContent;
  const items = slides[project.dataset.id];
  const slot = container.querySelector('.media-slot');
  const source = project.querySelector('h3 a').href;
  const buttons = [];
  let active = start;
  let swipe;
  let suppressClickUntil = 0;
  let pager;
  let arrows;

  function show(index) {
    active = (index + items.length) % items.length;
    const item = items[active];
    slot.querySelector('video')?.pause();
    if (item.video) {
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'none';
      video.poster = item.src;
      video.src = item.video;
      video.setAttribute('aria-label', item.alt);
      slot.replaceChildren(video);
    } else {
      const img = document.createElement('img');
      img.alt = item.alt;
      img.width = item.width;
      img.height = item.height;
      img.src = item.src;
      if (inDialog) slot.replaceChildren(img);
      else {
        const link = document.createElement('a');
        link.className = 'project-link';
        link.href = source;
        link.setAttribute('aria-label', labels.open + ' ' + title);
        link.append(img);
        slot.replaceChildren(link);
      }
    }
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === active)));
  }

  if (items.length > 1) {
    arrows = document.createElement('div');
    arrows.className = 'slide-arrows';
    for (const [direction, label] of [[-1, labels.previous], [1, labels.next]]) {
      const arrow = document.createElement('button');
      arrow.type = 'button';
      arrow.setAttribute('aria-label', label + ' · ' + title);
      arrow.title = label;
      arrow.addEventListener('click', () => show(active + direction));
      arrows.append(arrow);
    }
    pager = document.createElement('div');
    pager.className = 'slide-picker';
    pager.setAttribute('role', 'group');
    pager.setAttribute('aria-label', labels.browse + ' ' + title);
    items.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      const medium = item.video ? 'Video' : labels.image;
      button.setAttribute('aria-label', `${medium} ${index + 1} ${labels.of} ${items.length} · ${title}`);
      button.setAttribute('aria-pressed', String(index === active));
      button.addEventListener('click', () => show(index));
      pager.append(button);
      buttons.push(button);
    });
    container.append(arrows, pager);
  }
  function keydown(event) {
    if (event.target.closest('video')) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const onPager = pager?.contains(document.activeElement);
    const onImage = slot.contains(document.activeElement);
    show(active + (event.key === 'ArrowRight' ? 1 : -1));
    if (onPager) buttons[active].focus();
    else if (onImage) (slot.querySelector('a,video') || buttons[active])?.focus();
  }
  function touchStart(event) {
    swipe = event.touches.length === 1 ? [event.touches[0].clientX, event.touches[0].clientY] : null;
  }
  function touchEnd(event) {
    if (!swipe || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - swipe[0];
    const dy = event.changedTouches[0].clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    suppressClickUntil = performance.now() + 400;
    show(active + (dx < 0 ? 1 : -1));
  }
  function guardClick(event) {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  if (pager) {
    container.addEventListener('keydown', keydown);
    slot.addEventListener('touchstart', touchStart, {passive:true});
    slot.addEventListener('touchend', touchEnd, {passive:true});
    slot.addEventListener('click', guardClick, true);
  }
  // Keep the server-rendered, lazy-loaded first image on initial grid display.
  if (inDialog || items[start].video) show(start);
  return {
    get index() {return active;},
    destroy() {
      slot.querySelector('video')?.pause();
      container.removeEventListener('keydown', keydown);
      slot.removeEventListener('touchstart', touchStart);
      slot.removeEventListener('touchend', touchEnd);
      slot.removeEventListener('click', guardClick, true);
      arrows?.remove();
      pager?.remove();
    }
  };
}
for (const project of projects) galleries.set(project, gallery(project.querySelector('.frame'), project, 0, false));

function displayProject(project, index = 0) {
  currentProject = project;
  detailGallery?.destroy();
  detailGallery = gallery(dialog.querySelector('.dialog-art'), project, index, true);
  dialog.querySelector('#titolo-scheda').textContent = project.querySelector('h3').textContent;
  dialog.querySelector('#ambito').textContent = project.querySelector('figcaption span').textContent;
  dialog.querySelector('#descrizione').textContent = project.dataset.description;
  dialog.querySelector('#post').href = project.querySelector('h3 a').href;
  dialog.scrollTop = 0;
}
function stepProject(direction) {
  const available = selection.includes(currentProject) ? selection : projects;
  const index = available.indexOf(currentProject);
  displayProject(available[(index + direction + available.length) % available.length]);
}
if (typeof dialog.showModal === 'function') {
  document.addEventListener('click', event => {
    const trigger = event.target.closest('.project-link');
    if (!trigger || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const project = trigger.closest('.project');
    if (!project) return;
    event.preventDefault();
    returnTarget = trigger;
    for (const video of document.querySelectorAll('.project video')) video.pause();
    displayProject(project, galleries.get(project).index);
    dialog.querySelector('.dialog-controls').hidden = selection.length === 1 && selection.includes(project);
    dialog.showModal();
    document.body.classList.add('show-detail');
    dialog.querySelector('.close').focus();
  });
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    detailGallery?.destroy();
    detailGallery = null;
    document.body.classList.remove('show-detail');
    returnTarget?.focus({preventScroll:true});
  });
  dialog.querySelector('#prev').addEventListener('click', () => stepProject(-1));
  dialog.querySelector('#next').addEventListener('click', () => stepProject(1));
  dialog.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.closest('video')) return;
    if (event.key === 'ArrowLeft') stepProject(-1);
    if (event.key === 'ArrowRight') stepProject(1);
  });
}

(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(hover: hover) and (pointer: fine)');
  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (reducedMotion.matches || target.matches(':focus-within')) continue;
      target.animate([
        { opacity: .18, transform: 'translateY(35px)', clipPath: 'inset(8% 0 0)' },
        { opacity: 1, transform: 'translateY(0)', clipPath: 'inset(0)' }
      ], { duration: 720, easing: 'cubic-bezier(.18,.72,.24,1)' });
    }
  }, { threshold: .12 });
  document.querySelectorAll('.project').forEach(project => observer.observe(project));

  for (const id of ['gino-paoli', 'red-tenax', 'futura-records', 'ciclope-beach-marchio']) {
    const frame = document.querySelector(`[data-id="${id}"] .frame`);
    let detail;
    frame.addEventListener('pointerenter', () => {
      if (detail || !desktop.matches || reducedMotion.matches) return;
      detail = document.createElement('img');
      detail.className = 'motion-detail';
      detail.alt = '';
      detail.setAttribute('aria-hidden', 'true');
      detail.src = slides[id][1].src;
      frame.insertBefore(detail, frame.querySelector('.slide-arrows'));
    });
    new MutationObserver(() => {
      detail?.remove();
      detail = undefined;
    }).observe(frame.querySelector('.media-slot'), { childList: true });
  }
})();


(() => {
  if (!('IntersectionObserver' in window)) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const slot = document.querySelector('[data-id="airless"] .media-slot');
  let visible = false;
  function playback() {
    const video = slot.querySelector('video');
    if (!video) return;
    if (visible && !preference.matches && !dialog.open && !document.hidden) {
      video.muted = true;
      video.loop = true;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  }, { threshold: .6 });
  visibility.observe(slot);
  new MutationObserver(playback).observe(slot, { childList: true });
  preference.addEventListener('change', playback);
  dialog.addEventListener('close', playback);
  document.addEventListener('visibilitychange', playback);
})();

/* Anteprima: animazioni più importanti, leggere */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;
  // Hero: lettere a cascata
  const h1 = document.querySelector('.hero h1');
  if (h1) {
    const square = h1.querySelector('.punto-quadrato');
    const text = h1.textContent.trim();
    h1.textContent = '';
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'char'; s.style.setProperty('--i', i);
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      h1.append(s);
    });
    if (square) h1.append(square);
  }
  // Marquee tra hero e progetti
  const work = document.querySelector('.work');
  if (work) {
    const en = document.documentElement.lang === 'en';
    const words = en ? 'Visual identities · Posters · Record sleeves · Branding · Motion · ' : 'Identità visive · Manifesti · Copertine LP · Branding · Motion · ';
    const m = document.createElement('div'); m.className = 'marquee'; m.setAttribute('aria-hidden','true');
    const t = document.createElement('div'); t.className = 'marquee-track';
    t.innerHTML = (words.replaceAll('·','<b>·</b>')).repeat(6);
    m.append(t); work.before(m);
  }
  // Reveal a cascata per progetti, titoli, bio, contatti
  const targets = document.querySelectorAll('.project, .work-head h2, .profile-heading, .bio-copy p, .foot-top, .contact-links a');
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  targets.forEach((el, i) => { el.classList.add('reveal'); el.style.setProperty('--d', (i % 3) * 110 + 'ms'); io.observe(el); });
  // Parallasse leggero sul marchio footer
  const mark = document.querySelector('.footer-mark');
  if (mark) {
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const r = mark.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, 1 - r.top / innerHeight));
        mark.style.transform = `rotate(${p * 24 - 12}deg) translateY(${(1 - p) * 18}px)`;
        ticking = false;
      });
    }, { passive: true });
  }
})();
