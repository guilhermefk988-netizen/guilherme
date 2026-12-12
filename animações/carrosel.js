// CircularCarousel — versão JS puro (sem React, sem bibliotecas)
// Carrossel 3D circular: cylinder, orbit, wheel e panorama.

const photo = id => `https://images.unsplash.com/${id}?w=900&q=80&auto=format&fit=max&sat=-100`;

const DEFAULT_ITEMS = [
  { src: photo('photo-1506744038136-46273834b3fb'), alt: 'Mist drifting through a mountain valley', title: 'Valley', subtitle: 'Landscape' },
  { src: photo('photo-1524504388940-b1c1722653e1'), alt: 'A woman with long hair in soft studio light', title: 'Portrait', subtitle: 'Studio' },
  { src: photo('photo-1486406146926-c627a92ad1ab'), alt: 'Glass towers seen from street level', title: 'Towers', subtitle: 'Architecture' },
  { src: photo('photo-1502680390469-be75c86b636f'), alt: 'A surfer carving inside a breaking wave', title: 'Swell', subtitle: 'Ocean' },
  { src: photo('photo-1487958449943-2429e8be8625'), alt: 'An angular white building against the sky', title: 'Facade', subtitle: 'Architecture' },
  { src: photo('photo-1509631179647-0177331693ae'), alt: 'A model in striped trousers leaning on a wall', title: 'Pose', subtitle: 'Editorial' },
  { src: photo('photo-1519681393784-d120267933ba'), alt: 'The Milky Way above snowy peaks', title: 'Night', subtitle: 'Sky' },
  { src: photo('photo-1485968579580-b6d095142e6e'), alt: 'A woman in a long coat on a city street', title: 'Street', subtitle: 'Editorial' },
  { src: photo('photo-1493246507139-91e8fad9978e'), alt: 'Mountains mirrored in a still lake', title: 'Mirror', subtitle: 'Landscape' },
  { src: photo('photo-1511818966892-d7d671e672a2'), alt: 'A glass skyscraper under a cloudy sky', title: 'Glass', subtitle: 'Architecture' }
];

const PRESETS = {
  cylinder: { axis: 'y', tilt: -5, perspective: 2500, curve: 1, spread: 1, inward: false, billboard: false, backfaces: true, window: 0 },
  orbit: { axis: 'y', tilt: -16, perspective: 1500, curve: 200, spread: 1.45, inward: false, billboard: true, backfaces: false, window: 0 },
  wheel: { axis: 'x', tilt: 0, perspective: 1800, curve: 0, spread: 1, inward: false, billboard: false, backfaces: true, window: 1.7 },
  panorama: { axis: 'y', tilt: 0, perspective: 0, curve: 1, spread: 1, inward: true, billboard: false, backfaces: false, window: 0 }
};

const DEFAULTS = {
  items: DEFAULT_ITEMS,
  preset: 'cylinder', // 'cylinder' | 'orbit' | 'wheel' | 'panorama'
  intro: 'rise', // 'assemble' | 'rise' | 'spin' | 'none'
  cardWidth: 220,
  aspectRatio: 1,
  gap: 25,
  curve: undefined,
  tilt: undefined,
  perspective: undefined,
  autoplay: 'drift', // 'drift' | 'step' | 'off'
  speed: 14,
  interval: 3,
  direction: 'left', // 'left' | 'right'
  draggable: true,
  momentum: 0.6,
  snap: true,
  pauseOnHover: true,
  focusOnClick: true,
  parallax: 0.3,
  stretch: 0.5,
  depthFade: 0.55,
  fadeColor: '#000000',
  innerShade: 0.6,
  cornerRadius: 12,
  captions: false,
  onChange: undefined, // (index) => {}
  onItemClick: undefined // (item, index) => {}
};

const INTRO_LENGTH = { assemble: 1500, rise: 1400, spin: 1800, none: 0 };
const TILES = 8;
const OVERLAP = 2.5;
const DRAG_THRESHOLD = 5;
const SPRING = 118;
const SETTLE_SPEED = 9;
const CAPTION_SPACE = 76;
const SWAP_LENGTH = 700;
const SWAP_SPREAD = 420;
const TO_RAD = Math.PI / 180;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap = degrees => ((((degrees + 180) % 360) + 360) % 360) - 180;
const easeOut = t => 1 - Math.pow(1 - t, 4);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
const px = v => `${v}px`;

const rotateX = (p, degrees) => {
  const r = degrees * TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
};

const rotateY = (p, degrees) => {
  const r = degrees * TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

const h = (tag, className, attrs) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (attrs) for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};

// CSS do componente, injetado uma única vez (substitui o CircularCarousel.css)
const injectStyles = () => {
  if (document.getElementById('circular-carousel-styles')) return;
  const style = document.createElement('style');
  style.id = 'circular-carousel-styles';
  style.textContent = `
.circular-carousel { position: relative; overflow: hidden; outline: none; user-select: none; -webkit-user-select: none; touch-action: pan-y; --cc-fade: #000; --cc-radius: 12px; --cc-inner: 0.4; }
.circular-carousel[data-axis="x"] { touch-action: pan-x; }
.circular-carousel[data-draggable] { cursor: grab; }
.circular-carousel[data-dragging] { cursor: grabbing; }
.circular-carousel:focus-visible { outline: 2px solid rgba(255,255,255,0.6); outline-offset: -2px; }
.circular-carousel__view { position: absolute; inset: 0; opacity: 0; transition: opacity 0.5s ease; }
.circular-carousel[data-ready] .circular-carousel__view { opacity: 1; }
.circular-carousel__stage, .circular-carousel__camera, .circular-carousel__ring { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
.circular-carousel__camera, .circular-carousel__ring { transform-style: preserve-3d; }
.circular-carousel__card { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-style: preserve-3d; will-change: transform; }
.circular-carousel__tile { position: absolute; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.circular-carousel__frame { position: relative; width: 100%; overflow: hidden; background: #161616; }
.circular-carousel__photo { position: absolute; display: block; max-width: none; object-fit: cover; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.circular-carousel__photo--leaving { animation: cc-leave ${SWAP_LENGTH}ms cubic-bezier(0.4, 0, 0.2, 1) both; }
.circular-carousel__inner { position: absolute; inset: 0; background: #000; opacity: calc(1 - var(--cc-inner)); pointer-events: none; }
.circular-carousel__shade { position: absolute; inset: 0; background: var(--cc-fade); opacity: var(--cc-depth, 0); pointer-events: none; }
.circular-carousel__caption { position: absolute; left: 0; right: 0; bottom: 0; height: ${CAPTION_SPACE}px; display: flex; align-items: center; justify-content: space-between; padding: 0 28px; color: #fff; pointer-events: none; font: 500 15px/1.2 system-ui, sans-serif; }
.circular-carousel__title { display: flex; flex-direction: column; gap: 3px; font-size: 18px; font-weight: 600; animation: cc-title 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.circular-carousel__subtitle { font-size: 12px; font-weight: 400; opacity: 0.6; letter-spacing: 0.08em; text-transform: uppercase; }
.circular-carousel__count { display: flex; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
.circular-carousel__slash { opacity: 0.4; }
.circular-carousel__digits { display: inline-flex; }
.circular-carousel__digit { display: inline-block; height: 1em; line-height: 1; overflow: hidden; }
.circular-carousel__reel { display: flex; flex-direction: column; transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1); }
.circular-carousel__reel > span { display: block; height: 1em; line-height: 1; }
.circular-carousel__live { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
@keyframes cc-leave { from { opacity: 1; } to { opacity: 0; } }
@keyframes cc-title { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
`;
  document.head.appendChild(style);
};

/**
 * Cria o carrossel dentro de um elemento (o elemento precisa ter altura!).
 * @param {HTMLElement|string} target  elemento ou seletor CSS
 * @param {object} options             mesmas props do componente React
 * @returns {{ update, destroy, next, prev, goTo }}
 */
export function createCircularCarousel(target, options = {}) {
  const root = typeof target === 'string' ? document.querySelector(target) : target;
  if (!root) throw new Error('CircularCarousel: container não encontrado');

  injectStyles();

  const changedPosition = getComputedStyle(root).position === 'static';
  if (changedPosition) root.style.position = 'relative';
  root.classList.add('circular-carousel');
  root.setAttribute('role', 'region');
  root.setAttribute('aria-roledescription', 'carousel');
  root.setAttribute('aria-label', 'Image carousel');
  root.tabIndex = 0;

  let o = { ...DEFAULTS, ...options };
  const normalize = items => (items && items.length ? items : DEFAULT_ITEMS);
  const keyOf = items => items.map(item => item.src).join('|');

  let list = normalize(o.items);
  let leaving = null;
  let leavingTimer = 0;
  let loadToken = 0;
  let ready = false;
  let active = 0;
  let destroyed = false;
  let S = null; // configurações derivadas
  let tiles = [];

  const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  const state = {
    angle: 0,
    velocity: 0,
    target: null,
    dir: 0,
    press: null,
    drag: false,
    hover: false,
    pointer: { inside: false, x: 0, y: 0 },
    yaw: 0,
    pitch: 0,
    intro: null,
    introDone: false,
    holdUntil: 0,
    stepAt: 0,
    suppressClick: false,
    wheelTimer: 0,
    fit: 1,
    shift: 0,
    drop: 0,
    last: 0
  };

  // ---------- Estrutura fixa do DOM ----------
  root.replaceChildren();
  const view = h('div', 'circular-carousel__view');
  const stage = h('div', 'circular-carousel__stage');
  const camera = h('div', 'circular-carousel__camera');
  const ring = h('div', 'circular-carousel__ring');
  camera.appendChild(ring);
  stage.appendChild(camera);
  view.appendChild(stage);
  const liveEl = h('div', 'circular-carousel__live', { 'aria-live': 'polite', 'aria-atomic': 'true' });
  root.append(view, liveEl);

  let cardEls = [];
  let captionEl = null;
  let titleEl = null;
  let digitsEl = null;

  // ---------- Configurações derivadas ----------
  const computeSettings = () => {
    const count = list.length;
    const shape = PRESETS[o.preset] ? o.preset : 'cylinder';
    const layout = PRESETS[shape];
    const axis = layout.axis;
    const tiltValue = o.tilt ?? layout.tilt;
    const curveValue = layout.billboard ? 0 : clamp(o.curve ?? layout.curve, 0, 1);
    const reduced = Boolean(reducedQuery?.matches);

    const cardW = Math.max(40, o.cardWidth);
    const cardH = cardW / clamp(o.aspectRatio, 0.2, 5);
    const along = axis === 'x' ? cardH : cardW;
    const step = 360 / count;

    const n = Math.max(count, 3);
    const pitch = (along + o.gap) * layout.spread;
    const chord = pitch / (2 * Math.sin(Math.PI / n));
    const arc = (n * pitch) / (2 * Math.PI);
    const radius = Math.max(chord + (arc - chord) * curveValue, along * 0.6);

    const total = curveValue > 0.001 ? TILES : 1;
    const length = along / total;
    const bend = curveValue > 0.001 ? radius / curveValue : 0;
    tiles = Array.from({ length: total }, (_, index) => {
      const start = index * length - (index > 0 ? OVERLAP / 2 : 0);
      const end = (index + 1) * length + (index < total - 1 ? OVERLAP / 2 : 0);
      const center = (start + end) / 2 - along / 2;
      const alpha = bend ? center / bend : 0;
      const shift = bend ? bend * Math.sin(alpha) : center;
      const sink = bend ? bend * (1 - Math.cos(alpha)) : 0;
      const depth = layout.inward ? sink : -sink;
      const turn = ((layout.inward ? -alpha : alpha) * 180) / Math.PI;
      const move =
        axis === 'x'
          ? `translate3d(0px, ${shift}px, ${depth}px) rotateX(${-turn}deg)`
          : `translate3d(${shift}px, 0px, ${depth}px) rotateY(${turn}deg)`;
      return { index, total, start, end, size: end - start, move };
    });

    S = {
      count,
      step,
      radius,
      layout,
      axis,
      shape,
      tilt: tiltValue,
      perspective: layout.inward ? radius : (o.perspective ?? layout.perspective),
      cardW,
      cardH,
      along,
      intro: reduced ? 'none' : o.intro in INTRO_LENGTH ? o.intro : 'rise',
      autoplay: reduced ? 'off' : o.autoplay,
      speed: o.speed,
      interval: Math.max(0.5, o.interval),
      draggable: o.draggable,
      momentum: clamp(o.momentum, 0, 1),
      snap: o.snap,
      pauseOnHover: o.pauseOnHover,
      parallax: reduced ? 0 : clamp(o.parallax, 0, 1),
      stretch: reduced ? 0 : clamp(o.stretch, 0, 1),
      depthFade: clamp(o.depthFade, 0, 1),
      captions: o.captions,
      reduced
    };

    state.dir = (o.direction === 'right' ? 1 : -1) * (layout.inward ? -1 : 1);
  };

  const applyRootAttrs = () => {
    root.style.setProperty('--cc-fade', o.fadeColor);
    root.style.setProperty('--cc-radius', `${Math.max(0, o.cornerRadius)}px`);
    root.style.setProperty('--cc-inner', (1 - clamp(o.innerShade, 0, 1)).toFixed(3));
    root.setAttribute('data-axis', S.axis);
    root.setAttribute('data-shape', S.shape);
    root.toggleAttribute('data-ready', ready);
    root.toggleAttribute('data-draggable', Boolean(o.draggable));
  };

  // ---------- Montagem dos cards ----------
  const buildTile = (item, tile, back, index) => {
    const axis = S.axis;
    const strip = back ? tile.total - 1 - tile.index : tile.index;
    const first = strip === 0;
    const last = strip === tile.total - 1;
    const r = 'var(--cc-radius)';
    const frameRadius =
      axis === 'x'
        ? `${first ? r : 0} ${first ? r : 0} ${last ? r : 0} ${last ? r : 0}`
        : `${first ? r : 0} ${last ? r : 0} ${last ? r : 0} ${first ? r : 0}`;
    const offset = back ? S.along - tile.end : tile.start;
    const size = tile.size;
    const box =
      axis === 'x'
        ? { left: -S.cardW / 2, top: -size / 2, width: S.cardW, height: size }
        : { left: -size / 2, top: -S.cardH / 2, width: size, height: S.cardH };
    const photoBox =
      axis === 'x'
        ? { left: 0, top: -offset, width: S.cardW, height: S.cardH }
        : { left: -offset, top: 0, width: S.cardW, height: S.cardH };
    const flip = axis === 'x' ? ' rotateX(180deg)' : ' rotateY(180deg)';

    const tileEl = h('div', 'circular-carousel__tile', { 'aria-hidden': 'true' });
    tileEl.style.left = px(box.left);
    tileEl.style.top = px(box.top);
    tileEl.style.width = px(box.width);
    tileEl.style.height = px(box.height);
    tileEl.style.transform = tile.move + (back ? flip : '');

    const frame = h('div', 'circular-carousel__frame');
    frame.style.height = px(axis === 'x' ? size : S.cardH);
    frame.style.borderRadius = frameRadius;

    const makeImg = (src, extraClass) => {
      const img = h('img', `circular-carousel__photo${extraClass ? ` ${extraClass}` : ''}`);
      img.alt = '';
      img.src = src;
      img.draggable = false;
      img.decoding = 'async';
      img.style.left = px(photoBox.left);
      img.style.top = px(photoBox.top);
      img.style.width = px(photoBox.width);
      img.style.height = px(photoBox.height);
      return img;
    };

    frame.appendChild(makeImg(item.src));
    const gone = leaving?.items[index];
    if (gone) {
      const old = makeImg(gone.src, 'circular-carousel__photo--leaving');
      old.style.animationDelay = `${Math.round(leaving.delays[index])}ms`;
      frame.appendChild(old);
    }
    if (back) frame.appendChild(h('div', 'circular-carousel__inner'));
    frame.appendChild(h('div', 'circular-carousel__shade'));
    tileEl.appendChild(frame);
    return tileEl;
  };

  const buildCards = () => {
    ring.replaceChildren();
    cardEls = list.map((item, index) => {
      const title = item.title || item.alt || `Image ${index + 1}`;
      const card = h('div', 'circular-carousel__card', {
        'data-cc-index': String(index),
        role: 'group',
        'aria-roledescription': 'slide',
        'aria-label': `${title}, ${index + 1} of ${S.count}`
      });
      tiles.forEach(tile => card.appendChild(buildTile(item, tile, false, index)));
      if (S.layout.backfaces) tiles.forEach(tile => card.appendChild(buildTile(item, tile, true, index)));
      ring.appendChild(card);
      return card;
    });
  };

  // ---------- Legenda ----------
  const setDigits = (el, value) => {
    const text = String(value).padStart(2, '0');
    while (el.children.length < text.length) {
      const digit = h('span', 'circular-carousel__digit');
      const reel = h('span', 'circular-carousel__reel');
      '0123456789'.split('').forEach(n => {
        const span = document.createElement('span');
        span.textContent = n;
        reel.appendChild(span);
      });
      digit.appendChild(reel);
      el.appendChild(digit);
    }
    while (el.children.length > text.length) el.lastChild.remove();
    text.split('').forEach((d, i) => {
      el.children[i].firstChild.style.transform = `translateY(${-Number(d) * 10}%)`;
    });
  };

  const updateCaption = () => {
    const current = list[active] || list[0];
    const label = current ? current.title || current.alt || `Image ${active + 1}` : '';
    liveEl.textContent = `${label}, ${active + 1} of ${S.count}`;
    if (!captionEl || !current) return;
    const fresh = h('span', 'circular-carousel__title');
    fresh.appendChild(document.createTextNode(current.title || current.alt || ''));
    if (current.subtitle) {
      const sub = h('span', 'circular-carousel__subtitle');
      sub.textContent = current.subtitle;
      fresh.appendChild(sub);
    }
    titleEl.replaceWith(fresh);
    titleEl = fresh;
    setDigits(digitsEl, active + 1);
  };

  const buildCaption = () => {
    captionEl?.remove();
    captionEl = null;
    if (!S.captions) {
      updateCaption();
      return;
    }
    captionEl = h('div', 'circular-carousel__caption', { 'aria-hidden': 'true' });
    titleEl = h('span', 'circular-carousel__title');
    const count = h('span', 'circular-carousel__count');
    digitsEl = h('span', 'circular-carousel__digits');
    const slash = h('span', 'circular-carousel__slash');
    slash.textContent = '/';
    const total = document.createElement('span');
    total.textContent = String(S.count).padStart(2, '0');
    count.append(digitsEl, slash, total);
    captionEl.append(titleEl, count);
    root.insertBefore(captionEl, liveEl);
    updateCaption();
  };

  // ---------- Animação ----------
  let raf = 0;
  let visible = true;

  const nearest = angle => Math.round(angle / S.step) * S.step;

  const measure = () => {
    const s = S;
    const rect = root.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const room = s.captions ? CAPTION_SPACE : 0;
    const width = rect.width * 0.94;
    const height = (rect.height - room) * 0.92;
    const P = s.perspective;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    if (s.layout.inward) {
      minX = -width / 2;
      maxX = width / 2;
      minY = -s.cardH / 2;
      maxY = s.cardH / 2;
    } else {
      const corners = [
        [-s.cardW / 2, -s.cardH / 2],
        [s.cardW / 2, -s.cardH / 2],
        [-s.cardW / 2, s.cardH / 2],
        [s.cardW / 2, s.cardH / 2]
      ];
      const limit = s.layout.window ? s.layout.window * s.step : 180;
      for (let a = -limit; a <= limit; a += limit / 24) {
        for (const [cx, cy] of corners) {
          let p;
          if (s.axis === 'x') {
            p = rotateY(rotateX([cx, cy, s.radius], -a), s.tilt);
          } else if (s.layout.billboard) {
            const c = rotateY([0, 0, s.radius], a);
            p = rotateX([c[0] + cx, cy, c[2]], s.tilt);
          } else {
            p = rotateX(rotateY([cx, cy, s.radius], a), s.tilt);
          }
          p = [p[0], p[1], p[2] - s.radius];
          if (p[2] >= P * 0.95) continue;
          const k = P / (P - p[2]);
          minX = Math.min(minX, p[0] * k);
          maxX = Math.max(maxX, p[0] * k);
          minY = Math.min(minY, p[1] * k);
          maxY = Math.max(maxY, p[1] * k);
        }
      }
    }
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const fit = Math.min(1, width / spanX, height / spanY);
    state.fit = fit;
    state.shift = -((minY + maxY) / 2) * fit - room / 2;
    state.drop = s.axis === 'x' ? (rect.width / fit) * 0.55 + s.cardW : (rect.height / fit) * 0.55 + s.cardH;
    stage.style.perspective = `${P}px`;
    stage.style.transform = `translate3d(0, ${state.shift}px, 0) scale(${fit})`;
  };

  const introCard = (elapsed, landing) => {
    if (!state.intro) return { radius: 1, lift: 0 };
    const type = state.intro.type;
    const reach = Math.abs(wrap(landing + state.angle));
    if (type === 'assemble') {
      const delay = (reach / 180) * 420;
      const p = easeOut(clamp((elapsed - delay) / 1080, 0, 1));
      return { radius: 1 + 0.6 * (1 - p), lift: 0 };
    }
    if (type === 'rise') {
      const delay = (reach / 180) * 480;
      const p = easeOutQuint(clamp((elapsed - delay) / 900, 0, 1));
      return { radius: 1, lift: (1 - p) * state.drop };
    }
    if (type === 'spin') {
      const p = easeOut(clamp(elapsed / INTRO_LENGTH.spin, 0, 1));
      return { radius: 1 + 0.28 * (1 - p), lift: 0 };
    }
    return { radius: 1, lift: 0 };
  };

  const setActive = index => {
    active = index;
    updateCaption();
    o.onChange?.(index);
  };

  const advance = (dt, now) => {
    const s = S;
    if (!state.introDone && ready) {
      if (!state.intro) {
        if (s.intro === 'none') state.introDone = true;
        else state.intro = { type: s.intro, start: now };
      }
      if (state.intro && now - state.intro.start >= INTRO_LENGTH[state.intro.type]) {
        state.intro = null;
        state.introDone = true;
      }
    }

    const paused = (s.pauseOnHover && state.hover) || state.drag || now < state.holdUntil;
    const cruise = s.autoplay === 'drift' && !paused && !state.intro ? s.speed * state.dir : 0;
    let busy = Boolean(state.intro) || state.drag;

    if (state.drag || state.intro) {
      state.velocity = state.drag ? state.velocity : 0;
    } else if (state.target !== null) {
      let remaining = dt;
      const damping = 2 * Math.sqrt(SPRING);
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 240);
        const accel = SPRING * (state.target - state.angle) - damping * state.velocity;
        state.velocity += accel * step;
        state.angle += state.velocity * step;
        remaining -= step;
      }
      if (Math.abs(state.target - state.angle) < 0.004 && Math.abs(state.velocity) < 0.03) {
        state.angle = state.target;
        state.velocity = 0;
        state.target = null;
      }
      busy = true;
    } else {
      const tau = 0.18 + s.momentum * 1.5;
      state.velocity += (cruise - state.velocity) * (1 - Math.exp(-dt / tau));
      state.angle += state.velocity * dt;
      if (cruise === 0 && s.snap && Math.abs(state.velocity) < SETTLE_SPEED) {
        state.target = nearest(state.angle);
      }
      busy = busy || cruise !== 0 || Math.abs(state.velocity) > 0.01 || state.target !== null;
    }

    if (s.autoplay === 'step' && !paused && !state.intro && state.introDone) {
      if (!state.stepAt) state.stepAt = now + s.interval * 1000;
      if (now >= state.stepAt) {
        state.target = (state.target ?? nearest(state.angle)) + s.step * state.dir;
        state.stepAt = now + s.interval * 1000;
      }
      busy = true;
    } else {
      state.stepAt = 0;
    }

    if (now < state.holdUntil) busy = true;

    const ease = 1 - Math.exp(-dt / 0.35);
    const aimYaw = state.pointer.inside ? state.pointer.x * s.parallax * 9 : 0;
    const aimPitch = state.pointer.inside ? -state.pointer.y * s.parallax * 6 : 0;
    state.yaw += (aimYaw - state.yaw) * ease;
    state.pitch += (aimPitch - state.pitch) * ease;
    if (Math.abs(aimYaw - state.yaw) > 0.01 || Math.abs(aimPitch - state.pitch) > 0.01) busy = true;

    return busy;
  };

  const render = now => {
    const s = S;
    const elapsed = state.intro ? now - state.intro.start : 0;
    const swell = 1 + s.stretch * 0.12 * Math.min(1, Math.abs(state.velocity) / 420);
    let spinOffset = 0;
    if (state.intro?.type === 'spin') {
      const p = easeOut(clamp(elapsed / INTRO_LENGTH.spin, 0, 1));
      spinOffset = -300 * state.dir * (1 - p);
    } else if (state.intro?.type === 'assemble') {
      const p = easeOut(clamp(elapsed / INTRO_LENGTH.assemble, 0, 1));
      spinOffset = -32 * state.dir * (1 - p);
    }
    const angle = state.angle + spinOffset;
    const R = s.radius * swell;

    if (s.axis === 'x') {
      camera.style.transform = `translate3d(0, 0, ${-R}px) rotateY(${s.tilt + state.yaw}deg) rotateX(${state.pitch}deg)`;
      ring.style.transform = `rotateX(${-angle}deg)`;
    } else if (s.layout.inward) {
      camera.style.transform = `translate3d(0, 0, ${s.perspective - 1}px) rotateX(${s.tilt + state.pitch}deg) rotateY(${state.yaw}deg)`;
      ring.style.transform = `rotateY(${angle}deg)`;
    } else {
      camera.style.transform = `translate3d(0, 0, ${-R}px) rotateX(${s.tilt + state.pitch}deg) rotateY(${state.yaw}deg)`;
      ring.style.transform = `rotateY(${angle}deg)`;
    }

    for (let index = 0; index < s.count; index++) {
      const card = cardEls[index];
      if (!card) continue;
      const base = index * s.step;
      const mod = introCard(elapsed, base);
      const r = R * mod.radius;
      let transform;
      if (s.axis === 'x') {
        transform = `rotateX(${-base}deg) translateZ(${r}px)`;
      } else if (s.layout.inward) {
        transform = `rotateY(${base}deg) translateZ(${-r}px)`;
      } else {
        transform = `rotateY(${base}deg) translateZ(${r}px)`;
        if (s.layout.billboard) transform += ` rotateY(${-(base + angle)}deg)`;
      }
      if (mod.lift) transform += s.axis === 'x' ? ` translateX(${mod.lift}px)` : ` translateY(${mod.lift}px)`;
      card.style.transform = transform;

      const world = wrap(base + angle);
      const facing = Math.cos(world * TO_RAD);
      if (s.layout.inward) card.style.visibility = Math.abs(world) > 86 ? 'hidden' : '';
      const fade = s.depthFade * Math.pow((1 - facing) / 2, 1.25);
      card.style.setProperty('--cc-depth', fade.toFixed(3));
    }

    const index = ((Math.round(-state.angle / s.step) % s.count) + s.count) % s.count || 0;
    if (index !== active) setActive(index);
  };

  const frame = now => {
    raf = 0;
    const dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 1 / 60;
    state.last = now;
    const busy = advance(dt, now);
    render(now);
    if (busy && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else state.last = 0;
  };

  const wake = () => {
    if (!raf && visible && !document.hidden && !destroyed) raf = requestAnimationFrame(frame);
  };

  const rebuild = () => {
    computeSettings();
    applyRootAttrs();
    buildCards();
    buildCaption();
    measure();
    render(performance.now());
    wake();
  };

  // ---------- Controles ----------
  const focusIndex = index => {
    let target = -index * S.step;
    target += 360 * Math.round((state.angle - target) / 360);
    state.target = target;
    state.holdUntil = performance.now() + 2800;
    wake();
  };

  const stepBy = delta => {
    const base = state.target ?? Math.round(state.angle / S.step) * S.step;
    state.target = base - delta * S.step * (S.layout.inward ? -1 : 1);
    state.holdUntil = performance.now() + 2800;
    wake();
  };

  const updatePointer = event => {
    const rect = root.getBoundingClientRect();
    const pointer = state.pointer;
    pointer.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointer.y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  };

  const onPointerDown = event => {
    state.suppressClick = false;
    if (!S.draggable || event.button !== 0) return;
    state.press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      angle: state.angle,
      moved: false,
      origin: 0,
      samples: [{ time: performance.now(), angle: state.angle }]
    };
  };

  const onPointerMove = event => {
    if (event.pointerType === 'mouse') {
      state.pointer.inside = true;
      updatePointer(event);
    }
    const press = state.press;
    if (!press || press.id !== event.pointerId) {
      wake();
      return;
    }
    const delta = S.axis === 'x' ? event.clientY - press.y : event.clientX - press.x;
    const cross = S.axis === 'x' ? event.clientX - press.x : event.clientY - press.y;
    if (!press.moved) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return;
      if (Math.abs(cross) > Math.abs(delta) * 1.2 && event.pointerType !== 'mouse') {
        state.press = null;
        return;
      }
      press.moved = true;
      press.origin = delta;
      state.drag = true;
      state.target = null;
      state.velocity = 0;
      root.setAttribute('data-dragging', '');
      try {
        root.setPointerCapture(event.pointerId);
      } catch {}
    }
    const perPixel = 180 / (Math.PI * S.radius * state.fit);
    state.angle = press.angle + (delta - press.origin) * perPixel * (S.layout.inward ? -1 : 1);
    const now = performance.now();
    press.samples.push({ time: now, angle: state.angle });
    while (press.samples.length > 2 && now - press.samples[0].time > 110) press.samples.shift();
    wake();
  };

  const releasePointer = event => {
    const press = state.press;
    if (!press || press.id !== event.pointerId) return;
    state.press = null;
    if (!press.moved) return;
    state.drag = false;
    root.removeAttribute('data-dragging');
    state.suppressClick = true;
    const first = press.samples[0];
    const last = press.samples[press.samples.length - 1];
    const span = (last.time - first.time) / 1000;
    const velocity = span > 0.008 ? clamp((last.angle - first.angle) / span, -1400, 1400) : 0;
    state.velocity = velocity;
    if (Math.abs(velocity) > 60) state.dir = Math.sign(velocity);
    const coasting = S.autoplay === 'drift' && !(S.pauseOnHover && state.hover && event.pointerType === 'mouse');
    if (S.snap && !coasting) {
      const tau = 0.18 + S.momentum * 1.5;
      state.target = Math.round((state.angle + velocity * tau * 0.55) / S.step) * S.step;
    }
    wake();
  };

  const onPointerEnter = event => {
    if (event.pointerType !== 'mouse') return;
    state.hover = true;
    wake();
  };

  const onPointerLeave = event => {
    if (event.pointerType === 'mouse') {
      state.hover = false;
      state.pointer.inside = false;
    }
    wake();
  };

  const onClick = event => {
    if (state.suppressClick) {
      state.suppressClick = false;
      return;
    }
    const card = event.target.closest?.('[data-cc-index]');
    if (!card) return;
    const index = Number(card.getAttribute('data-cc-index'));
    if (o.focusOnClick) focusIndex(index);
    o.onItemClick?.(list[index], index);
  };

  const onKeyDown = event => {
    const forward = S.axis === 'x' ? 'ArrowDown' : 'ArrowRight';
    const backward = S.axis === 'x' ? 'ArrowUp' : 'ArrowLeft';
    if (event.key === forward) stepBy(1);
    else if (event.key === backward) stepBy(-1);
    else if (event.key === 'Home') focusIndex(0);
    else if (event.key === 'End') focusIndex(S.count - 1);
    else if (event.key === 'Enter' || event.key === ' ') o.onItemClick?.(list[active], active);
    else return;
    event.preventDefault();
  };

  const onWheel = event => {
    if (!S.draggable) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0;
    if (!delta) return;
    event.preventDefault();
    const perPixel = 180 / (Math.PI * S.radius * state.fit);
    const sign = S.layout.inward ? -1 : 1;
    state.target = null;
    state.angle -= delta * perPixel * sign;
    state.velocity = -delta * perPixel * sign * 30;
    state.holdUntil = performance.now() + 1600;
    clearTimeout(state.wheelTimer);
    state.wheelTimer = setTimeout(() => {
      if (S.snap) state.target = nearest(state.angle + state.velocity * 0.12);
      wake();
    }, 140);
    wake();
  };

  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      state.last = 0;
    } else wake();
  };

  const onReducedChange = () => {
    rebuild();
  };

  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', releasePointer);
  root.addEventListener('pointercancel', releasePointer);
  root.addEventListener('pointerenter', onPointerEnter);
  root.addEventListener('pointerleave', onPointerLeave);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('visibilitychange', onVisibility);
  reducedQuery?.addEventListener?.('change', onReducedChange);

  const resizeObserver = new ResizeObserver(() => {
    if (!S) return;
    measure();
    wake();
  });
  resizeObserver.observe(root);

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
      state.last = 0;
    }
  });
  intersectionObserver.observe(root);

  // ---------- Carregamento das imagens ----------
  const loadImages = next => {
    const sources = next.slice(0, 16).map(item => item.src);
    const load = src =>
      new Promise(resolve => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => (image.decode ? image.decode().then(resolve, resolve) : resolve());
        image.onerror = resolve;
        image.src = src;
      });
    const timeout = new Promise(resolve => setTimeout(resolve, 2400));
    return Promise.race([Promise.all(sources.map(load)), timeout]);
  };

  const setItems = next => {
    const token = ++loadToken;
    const smooth = ready && next.length === list.length;
    if (!smooth) {
      ready = false;
      root.removeAttribute('data-ready');
      leaving = null;
      list = next;
      rebuild();
    }
    loadImages(next).then(() => {
      if (destroyed || token !== loadToken) return;
      if (smooth) {
        const previous = list;
        if (!S.reduced && previous !== next) {
          leaving = {
            id: (leaving?.id || 0) + 1,
            items: previous,
            delays: previous.map((_, index) => (Math.abs(wrap(index * S.step + state.angle)) / 180) * SWAP_SPREAD)
          };
          clearTimeout(leavingTimer);
          leavingTimer = setTimeout(() => {
            leaving = null;
            root.querySelectorAll('.circular-carousel__photo--leaving').forEach(node => node.remove());
          }, SWAP_LENGTH + SWAP_SPREAD + 80);
        }
        list = next;
        rebuild();
        return;
      }
      state.introDone = false;
      state.intro = null;
      ready = true;
      root.setAttribute('data-ready', '');
      wake();
    });
  };

  setItems(list);

  return {
    /** Atualiza opções. Trocar `items` faz uma transição suave entre as imagens. */
    update(next = {}) {
      o = { ...o, ...next };
      const incoming = normalize(o.items);
      if (keyOf(incoming) !== keyOf(list)) setItems(incoming);
      rebuild();
    },
    next() {
      stepBy(1);
    },
    prev() {
      stepBy(-1);
    },
    goTo(index) {
      focusIndex(clamp(index, 0, S.count - 1));
    },
    /** Remove tudo e libera os listeners. */
    destroy() {
      destroyed = true;
      loadToken++;
      cancelAnimationFrame(raf);
      clearTimeout(leavingTimer);
      clearTimeout(state.wheelTimer);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerup', releasePointer);
      root.removeEventListener('pointercancel', releasePointer);
      root.removeEventListener('pointerenter', onPointerEnter);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedQuery?.removeEventListener?.('change', onReducedChange);
      root.replaceChildren();
      root.classList.remove('circular-carousel');
      ['role', 'aria-roledescription', 'aria-label', 'data-axis', 'data-shape', 'data-ready', 'data-draggable', 'data-dragging', 'tabindex'].forEach(
        attr => root.removeAttribute(attr)
      );
      if (changedPosition) root.style.position = '';
    }
  };
}

export default createCircularCarousel;