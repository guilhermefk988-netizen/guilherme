// MatrixVeil — imagem normal; onde o mouse passa surge a chuva de código verde (estilo Matrix)
// JS puro, sem bibliotecas (usa Canvas 2D)

const FONT = '"MS Gothic", "Noto Sans JP", "Hiragino Kaku Gothic Pro", monospace';

const DEFAULTS = {
  src: '', // imagem de fundo (vazio = só a chuva, sobre o que estiver atrás)
  fit: 'cover', // 'cover' | 'contain'
  onlyImage: true, // true = o efeito só aparece nos pixels visíveis da imagem (respeita PNG sem fundo)
  color: '#00ff41', // verde do rastro
  headColor: '#e8ffe8', // cor da "cabeça" de cada coluna
  fontSize: 16,
  charset: 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFZ<>/|=+*#$%&',
  speedMin: 140, // velocidade mínima das colunas (px/s)
  speedMax: 520, // velocidade máxima
  trailMin: 8, // tamanho mínimo do rastro (em caracteres)
  trailMax: 30, // tamanho máximo
  revealRadius: 200, // raio da área ao redor do mouse
  softness: 0.1, // 0 = borda dura, 1 = borda bem suave
  linger: 0.9, // segundos que a área fica ativa depois que o mouse passa
  dim: 1.97, // 1 = preto total na área do mouse; menor deixa a imagem aparecer por trás
  density: 1.3 // quantidade de colunas (1 = normal, 2 = bem cheio)
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const rand = (min, max) => min + Math.random() * (max - min);

/**
 * @param {HTMLElement|string} target  elemento ou seletor CSS (precisa ter altura!)
 * @param {object} options
 * @returns {{ update(opts: object): void, destroy(): void }}
 */
export function createMatrixVeil(target, options = {}) {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container) throw new Error('MatrixVeil: container não encontrado');

  let s = { ...DEFAULTS, ...options };

  const changedPosition = getComputedStyle(container).position === 'static';
  if (changedPosition) container.style.position = 'relative';
  container.classList.add('matrix-veil');

  // Imagem normal (por baixo)
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  img.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;user-select:none;';
  container.appendChild(img);
  img.addEventListener('load', () => {
    drawShape();
    wake();
  });

  // Canvas da chuva (por cima, transparente)
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const rainCanvas = document.createElement('canvas');
  const rctx = rainCanvas.getContext('2d');
  const maskCanvas = document.createElement('canvas');
  const mctx = maskCanvas.getContext('2d');
  const shapeCanvas = document.createElement('canvas'); // silhueta da imagem (alpha)
  const sctx = shapeCanvas.getContext('2d');
  const shadeCanvas = document.createElement('canvas'); // preto da área, já recortado na silhueta
  const hctx = shadeCanvas.getContext('2d');
  let shapeReady = false;
  let sprite = null;

  let W = 1;
  let H = 1;
  let dpr = 1;
  let cell = 16;
  let cols = [];
  const stamps = [];
  const pointer = { x: 0, y: 0, inside: false, hasLast: false, lastX: 0, lastY: 0 };
  let visible = true;
  let raf = 0;
  let last = performance.now();

  const randomChar = () => s.charset[Math.floor(Math.random() * s.charset.length)];

  const LAYERS = [
    { scale: 0.6, alpha: 0.5, speedMul: 0.75 }, // fundo: pequenas e fracas
    { scale: 1, alpha: 0.9, speedMul: 1 }, // meio
    { scale: 1.45, alpha: 1, speedMul: 1.25 } // frente: grandes e rápidas
  ];

  const resetColumn = (col, initial) => {
    col.speed = rand(s.speedMin, s.speedMax) * dpr * col.speedMul;
    col.trail = Math.round(rand(s.trailMin, s.trailMax));
    col.chars = {};
    col.y = initial ? rand(0, H + col.trail * col.cell) : -rand(0, 14) * col.cell;
  };

  const buildColumns = () => {
    cols = [];
    LAYERS.forEach((layer, li) => {
      const c = Math.max(5, Math.round(cell * layer.scale));
      const colW = (c * 0.85) / Math.max(0.3, s.density);
      const count = Math.ceil(W / colW) + 1;
      for (let i = 0; i < count; i++) {
        const col = {
          layer: li,
          x: i * colW + rand(-colW * 0.4, colW * 0.4),
          cell: c,
          alpha: layer.alpha,
          speedMul: layer.speedMul,
          font: `${c}px ${FONT}`,
          speed: 0,
          trail: 0,
          y: 0,
          chars: {}
        };
        resetColumn(col, true);
        cols.push(col);
      }
    });
  };

  const buildSprite = () => {
    const R = s.revealRadius * dpr;
    const size = Math.max(2, Math.ceil(R * 2));
    sprite = document.createElement('canvas');
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext('2d');
    const inner = R * (1 - clamp(s.softness, 0.01, 1));
    const grad = g.createRadialGradient(R, R, inner, R, R, R);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  };

  const clearAll = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const drawShape = () => {
    shapeReady = false;
    sctx.clearRect(0, 0, W, H);
    if (!s.src || !s.onlyImage || !img.naturalWidth) return;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = s.fit === 'contain' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    sctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    shapeReady = true;
  };

  const resize = () => {
    W = Math.max(1, Math.round(container.clientWidth * dpr));
    H = Math.max(1, Math.round(container.clientHeight * dpr));
    [canvas, rainCanvas, maskCanvas, shapeCanvas, shadeCanvas].forEach(c => {
      c.width = W;
      c.height = H;
    });
    cell = Math.max(6, Math.round(s.fontSize * dpr));
    buildColumns();
    drawShape();
  };

  const configure = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (s.src) {
      if (img.getAttribute('src') !== s.src) img.src = s.src;
      img.style.display = 'block';
    } else {
      img.removeAttribute('src');
      img.style.display = 'none';
    }
    img.style.objectFit = s.fit;
    buildSprite();
    resize();
  };

  const glyph = (col, row) => {
    let ch = col.chars[row];
    if (!ch || Math.random() < 0.05) {
      ch = randomChar();
      col.chars[row] = ch;
    }
    return ch;
  };

  const frame = now => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const life = Math.max(0.05, s.linger) * 1000;
    const R = s.revealRadius * dpr;

    // Anda as colunas
    for (const col of cols) {
      col.y += col.speed * dt;
      if (col.y - col.trail * col.cell > H) resetColumn(col, false);
    }

    // Máscara: círculos suaves que somem com o tempo
    while (stamps.length && now - stamps[0].t > life) stamps.shift();
    mctx.clearRect(0, 0, W, H);
    for (const st of stamps) {
      const a = 1 - (now - st.t) / life;
      mctx.globalAlpha = a * a;
      mctx.drawImage(sprite, st.x - R, st.y - R);
    }
    if (pointer.inside) {
      mctx.globalAlpha = 1;
      mctx.drawImage(sprite, pointer.x - R, pointer.y - R);
    }
    mctx.globalAlpha = 1;

    // Área ativa (para desenhar só o necessário)
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const grow = (x, y) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };
    for (const st of stamps) grow(st.x, st.y);
    if (pointer.inside) grow(pointer.x, pointer.y);
    minX -= R;
    maxX += R;
    minY -= R;
    maxY += R;

    // Chuva de código
    rctx.globalCompositeOperation = 'source-over';
    rctx.clearRect(0, 0, W, H);
    rctx.textBaseline = 'top';
    rctx.shadowBlur = 0;
    rctx.fillStyle = s.color;
    let font = '';
    for (const col of cols) {
      if (col.x < minX || col.x > maxX) continue;
      if (col.font !== font) {
        font = col.font;
        rctx.font = font;
      }
      const c = col.cell;
      const headRow = Math.floor(col.y / c);
      for (let i = 1; i < col.trail; i++) {
        const row = headRow - i;
        const y = row * c;
        if (row < 0 || y > H || y < minY - c || y > maxY) continue;
        rctx.globalAlpha = col.alpha * Math.pow(1 - i / col.trail, 1.4);
        rctx.fillText(glyph(col, row), col.x, y);
      }
    }
    rctx.fillStyle = s.headColor;
    rctx.shadowColor = s.color;
    rctx.shadowBlur = cell * 0.8;
    font = '';
    for (const col of cols) {
      if (col.x < minX || col.x > maxX) continue;
      const c = col.cell;
      const row = Math.floor(col.y / c);
      const y = row * c;
      if (row < 0 || y > H || y < minY - c || y > maxY) continue;
      if (col.font !== font) {
        font = col.font;
        rctx.font = font;
      }
      rctx.globalAlpha = Math.min(1, col.alpha + 0.1);
      rctx.fillText(glyph(col, row), col.x, y);
    }
    rctx.globalAlpha = 1;
    rctx.shadowBlur = 0;

    // Só aparece onde a máscara permite
    rctx.globalCompositeOperation = 'destination-in';
    rctx.drawImage(maskCanvas, 0, 0);
    if (shapeReady) rctx.drawImage(shapeCanvas, 0, 0);
    rctx.globalCompositeOperation = 'source-over';

    // Resultado final
    ctx.clearRect(0, 0, W, H);
    if (s.dim > 0) {
      let shade = maskCanvas;
      if (shapeReady) {
        hctx.globalCompositeOperation = 'source-over';
        hctx.clearRect(0, 0, W, H);
        hctx.drawImage(maskCanvas, 0, 0);
        hctx.globalCompositeOperation = 'destination-in';
        hctx.drawImage(shapeCanvas, 0, 0);
        hctx.globalCompositeOperation = 'source-over';
        shade = shadeCanvas;
      }
      ctx.globalAlpha = clamp(s.dim, 0, 1);
      ctx.drawImage(shade, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(rainCanvas, 0, 0);

    const busy = pointer.inside || stamps.length > 0;
    if (busy && visible) raf = requestAnimationFrame(frame);
    else if (!busy) clearAll();
  };

  const wake = () => {
    if (raf || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  // Mouse / toque
  const locate = e => {
    const rect = container.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / (rect.width || 1)) * W,
      y: ((e.clientY - rect.top) / (rect.height || 1)) * H
    };
  };
  const addStamp = (x, y) => {
    stamps.push({ x, y, t: performance.now() });
    if (stamps.length > 400) stamps.shift();
  };
  const onMove = e => {
    const p = locate(e);
    const spacing = Math.max(4 * dpr, s.revealRadius * dpr * 0.2);
    if (pointer.hasLast) {
      const dx = p.x - pointer.lastX;
      const dy = p.y - pointer.lastY;
      const dist = Math.hypot(dx, dy);
      const steps = Math.floor(dist / spacing);
      for (let i = 1; i <= steps; i++) addStamp(pointer.lastX + (dx * i) / steps, pointer.lastY + (dy * i) / steps);
      if (steps > 0) {
        pointer.lastX = p.x;
        pointer.lastY = p.y;
      }
    } else {
      addStamp(p.x, p.y);
      pointer.lastX = p.x;
      pointer.lastY = p.y;
      pointer.hasLast = true;
    }
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    wake();
  };
  const onLeave = () => {
    pointer.inside = false;
    pointer.hasLast = false;
    wake();
  };

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerenter', onMove, { passive: true });
  container.addEventListener('pointerdown', onMove, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });
  container.addEventListener('pointercancel', onLeave, { passive: true });

  const resizeObserver = new ResizeObserver(() => {
    resize();
    wake();
  });
  resizeObserver.observe(container);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  intersectionObserver.observe(container);

  configure();

  return {
    /** Atualiza opções. Trocar `src` troca a imagem na hora. */
    update(next = {}) {
      s = { ...s, ...next };
      configure();
      wake();
    },
    /** Remove tudo e para a animação. */
    destroy() {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerenter', onMove);
      container.removeEventListener('pointerdown', onMove);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('pointercancel', onLeave);
      img.remove();
      canvas.remove();
      container.classList.remove('matrix-veil');
      if (changedPosition) container.style.position = '';
    }
  };
}

export default createMatrixVeil;