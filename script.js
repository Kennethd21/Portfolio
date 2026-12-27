// Digital Workbench Interactivity & Motion Suite
const workbench = document.querySelector('.workbench');
const layers = [...document.querySelectorAll('[data-depth]')];

// Capability detection — pointer type + motion preferences
const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
const coarsePointerQuery = window.matchMedia('(pointer: coarse)');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

// 3D Parallax Movement on Mouse Pointer (fine-pointer, motion-OK devices only)
if (workbench) {
  let mouseX = 0;
  let mouseY = 0;
  let currentX = 0;
  let currentY = 0;
  let isMoving = false;

  const onParallaxMove = (event) => {
    mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
    if (!isMoving) {
      isMoving = true;
      requestAnimationFrame(updateParallax);
    }
  };

  function updateParallax() {
    currentX += (mouseX - currentX) * 0.18;
    currentY += (mouseY - currentY) * 0.18;

    layers.forEach((layer) => {
      const depth = Number(layer.dataset.depth) || 0.1;
      const base = layer.classList.contains('hero__artifact') ? ' rotate(2deg)' : '';
      layer.style.transform = `translate(${currentX * depth * 22}px, ${currentY * depth * 16}px)${base}`;
    });

    if (Math.abs(mouseX - currentX) > 0.005 || Math.abs(mouseY - currentY) > 0.005) {
      requestAnimationFrame(updateParallax);
    } else {
      isMoving = false;
    }
  }

  function resetParallax() {
    layers.forEach((layer) => {
      layer.style.transform = layer.classList.contains('hero__artifact') ? 'rotate(2deg)' : '';
    });
    currentX = 0;
    currentY = 0;
  }

  function syncParallax() {
    const enabled = finePointerQuery.matches && !reducedMotionQuery.matches;
    if (enabled) {
      window.addEventListener('pointermove', onParallaxMove, { passive: true });
    } else {
      window.removeEventListener('pointermove', onParallaxMove);
      isMoving = false;
      resetParallax();
    }
  }
  syncParallax();
  finePointerQuery.addEventListener('change', syncParallax);
  reducedMotionQuery.addEventListener('change', syncParallax);
}

// Scroll Reveal Animations — re-trigger on every scroll-in/out
const revealItems = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
      } else {
        entry.target.classList.remove('is-revealed');
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-revealed'));
}

// Skill switchers
document.querySelectorAll('.skill-switch').forEach((switcher) => {
  switcher.addEventListener('click', () => {
    switcher.classList.toggle('is-active');
  });
});

// 3D Coverflow Carousel for Projects Bay
function initProjectCoverflow() {
  const frame = document.getElementById('coverflow-frame');
  const track = document.querySelector('.coverflow-track');
  if (!frame || !track) return;

  const allCards = [...track.querySelectorAll('.project-card')];
  const prevBtn = document.querySelector('.coverflow-nav--prev');
  const nextBtn = document.querySelector('.coverflow-nav--next');
  const pagination = document.getElementById('coverflow-pagination');
  const filterButtons = document.querySelectorAll('.project-filter');

  let activeCards = [...allCards];
  let count = activeCards.length;
  let pos = 0;
  let target = 0;
  let cardWidth = 0;
  let rafId = null;
  let dragData = null;

  const rotate = 38;
  const depth = 0.55;
  const falloff = 0.56;
  const fade = 0.12;
  const gap = 0.08;

  function indexAt(p) {
    if (count === 0) return 0;
    return ((Math.round(p) % count) + count) % count;
  }

  function paint() {
    if (!cardWidth || count === 0) return;
    const pitch = cardWidth * (1 + gap);

    activeCards.forEach((card, index) => {
      let offset = index - pos;
      if (count > 1) {
        offset = ((offset % count) + count) % count;
        if (offset > count / 2) offset -= count;
      }

      const distance = Math.abs(offset);
      const ramp = Math.pow(distance, falloff);
      const tilt = Math.min(rotate * ramp, 80) * Math.sign(offset);

      card.style.transform = `translateX(calc(-50% + ${offset * pitch}px)) translateZ(${-depth * cardWidth * ramp}px) rotateY(${-tilt}deg)`;
      const edge = count > 1 ? Math.min(1, Math.max(0, count / 2 - distance)) : 1;
      card.style.opacity = Math.max(0, 1 - fade * distance) * edge;
      card.style.zIndex = String(Math.round(100 - distance * 2));
      card.setAttribute('aria-hidden', String(distance > 2.5));
    });

    const activeIdx = indexAt(pos);
    if (pagination) {
      pagination.querySelectorAll('.coverflow-dot').forEach((dot, idx) => {
        dot.classList.toggle('is-active', idx === activeIdx);
      });
    }
  }

  function settle(t) {
    if (rafId) cancelAnimationFrame(rafId);
    target = t;

    function step() {
      const remaining = target - pos;
      if (Math.abs(remaining) < 0.001) {
        pos = target;
        paint();
        rafId = null;
        return;
      }
      pos += remaining * 0.28;
      paint();
      rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);
  }

  function goTo(index) {
    if (count <= 1) return;
    const nextTarget = index + Math.round((target - index) / count) * count;
    settle(nextTarget);
  }

  function nudge(by) {
    if (count <= 1) return;
    settle(Math.round(target) + by);
  }

  function updateCardsForFilter(category) {
    allCards.forEach((card) => {
      const match = category === 'all' || card.dataset.category === category;
      card.hidden = !match;
      card.style.display = match ? '' : 'none';
      if (!match) {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.8)';
      }
    });

    activeCards = allCards.filter((card) => !card.hidden);
    count = activeCards.length;
    pos = 0;
    target = 0;
    buildPagination();
    measure();
  }

  function buildPagination() {
    if (!pagination) return;
    pagination.innerHTML = '';
    activeCards.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.className = `coverflow-dot ${idx === 0 ? 'is-active' : ''}`;
      dot.setAttribute('aria-label', `Go to project ${idx + 1}`);
      dot.type = 'button';
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        goTo(idx);
      });
      pagination.appendChild(dot);
    });
  }

  allCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const activeIndex = activeCards.indexOf(card);
      if (activeIndex !== -1) goTo(activeIndex);
    });
  });

  filterButtons.forEach((filter) => {
    filter.addEventListener('click', () => {
      filterButtons.forEach((btn) => btn.classList.toggle('is-active', btn === filter));
      updateCardsForFilter(filter.dataset.filter);
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      nudge(-1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      nudge(1);
    });
  }

  frame.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); nudge(1); }
  });

  frame.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return;
    if (rafId) cancelAnimationFrame(rafId);
    try { frame.setPointerCapture(e.pointerId); } catch (_) { }
    dragData = { id: e.pointerId, x: e.clientX, pos, v: 0, t: performance.now() };
  });

  frame.addEventListener('pointermove', (e) => {
    if (!dragData || dragData.id !== e.pointerId) return;
    const pitch = cardWidth * (1 + gap);
    if (!pitch) return;
    const now = performance.now();
    const prevPos = pos;
    pos = dragData.pos - (e.clientX - dragData.x) / pitch;
    dragData.v = ((pos - prevPos) / Math.max(now - dragData.t, 1)) * 1000;
    dragData.t = now;
    paint();
  });

  const endDrag = (e) => {
    if (!dragData || dragData.id !== e.pointerId) return;
    const carried = Math.max(-2, Math.min(2, dragData.v * 0.18));
    settle(Math.round(pos + carried));
    dragData = null;
    try { frame.releasePointerCapture(e.pointerId); } catch (_) { }
  };

  frame.addEventListener('pointerup', endDrag);
  frame.addEventListener('pointercancel', endDrag);

  function measure() {
    if (activeCards.length > 0) {
      activeCards.forEach((card) => {
        card.style.height = 'auto';
      });

      let maxHeight = 0;
      activeCards.forEach((card) => {
        if (card.offsetHeight > maxHeight) {
          maxHeight = card.offsetHeight;
        }
      });

      activeCards.forEach((card) => {
        card.style.height = '';
      });

      if (maxHeight > 0) {
        track.style.height = `${maxHeight}px`;
      }
    }

    const sampleCard = activeCards[0] || allCards[0];
    if (sampleCard && sampleCard.offsetWidth > 0) {
      cardWidth = sampleCard.offsetWidth;
    } else if (frame.offsetWidth > 0) {
      cardWidth = Math.min(460, Math.max(280, frame.offsetWidth * 0.34));
    }
    if (cardWidth > 0) {
      paint();
    }
  }

  buildPagination();
  const observer = new ResizeObserver(measure);
  observer.observe(frame);
  measure();

  requestAnimationFrame(() => {
    measure();
  });
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measure);
  }
}

initProjectCoverflow();

// Custom Cat Cursor — works on desktop (mouse) and mobile (touch)
const catCursor = document.querySelector('.cat-cursor');
if (catCursor) {
  let cursorX = window.innerWidth / 2;
  let cursorY = window.innerHeight / 2;
  let curX = cursorX;
  let curY = cursorY;
  let rafId = null;
  let cursorEnabled = false;

  function renderCursor() {
    curX += (cursorX - curX) * 0.25;
    curY += (cursorY - curY) * 0.25;
    catCursor.style.left = `${curX}px`;
    catCursor.style.top = `${curY}px`;

    if (Math.abs(cursorX - curX) > 0.5 || Math.abs(cursorY - curY) > 0.5) {
      rafId = requestAnimationFrame(renderCursor);
    } else {
      rafId = null;
    }
  }

  const onCursorMove = (event) => {
    cursorX = event.clientX;
    cursorY = event.clientY;
    catCursor.classList.add('is-visible');
    if (!rafId) rafId = requestAnimationFrame(renderCursor);
  };

  const onTouchMove = (event) => {
    if (event.touches.length > 0) {
      const touch = event.touches[0];
      // On mobile, set position directly for responsive 1:1 mapping
      // instead of using easing (which was designed for mouse smooth following
      // and causes jitter when touch events fire 60fps+)
      cursorX = touch.clientX;
      cursorY = touch.clientY;
      catCursor.classList.add('is-visible');
      // Direct positioning — set left/top directly, no rAF queuing
      // The CSS transform translate(-50%, -50%) centers the 48px cursor on this position
      catCursor.style.left = `${cursorX}px`;
      catCursor.style.top = `${cursorY}px`;
    }
  };

  const onCursorOver = (event) => {
    const target = event.target instanceof Element ? event.target.closest('a, button, input, textarea, .desk-sticker, .skill-switch, .portrait-frame__image-wrap, [data-clickable]') : null;
    if (!target) return;
    catCursor.classList.add('is-hovering');
    const state = catCursor.querySelector('.cat-cursor__state');
    if (state) {
      if (target.closest('.desk-sticker')) {
        state.textContent = 'MEOW!';
      } else if (target.closest('.portrait-frame__image-wrap:not(.is-unlocked)')) {
        state.textContent = 'SCRATCH!';
      } else if (target.matches('a')) {
        state.textContent = 'GO';
      } else {
        state.textContent = 'TAP';
      }
    }
  };

  const onCursorOut = (event) => {
    const target = event.target instanceof Element ? event.target.closest('a, button, input, textarea, .desk-sticker, .skill-switch, .portrait-frame__image-wrap, [data-clickable]') : null;
    const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest('a, button, input, textarea, .desk-sticker, .skill-switch, .portrait-frame__image-wrap, [data-clickable]') : null;
    if (target && !next) catCursor.classList.remove('is-hovering');
  };

  function syncCursor() {
    const enable = finePointerQuery.matches;
    // If state hasn't changed, only re-apply if we're on mobile and listeners were removed
    if (enable === cursorEnabled && cursorEnabled !== false) return;
    cursorEnabled = enable;
    // Remove all existing listeners first
    document.removeEventListener('pointermove', onCursorMove);
    document.removeEventListener('pointerover', onCursorOver);
    document.removeEventListener('pointerout', onCursorOut);
    document.removeEventListener('touchmove', onTouchMove);
    if (enable) {
      // Desktop: use pointer events
      document.addEventListener('pointermove', onCursorMove, { passive: true });
      document.addEventListener('pointerover', onCursorOver);
      document.addEventListener('pointerout', onCursorOut);
      catCursor.classList.add('is-visible');
    } else {
      // Mobile/coarse pointer: always set up touch move to avoid cursor staying centered
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReducedMotion) {
        document.addEventListener('touchmove', onTouchMove, { passive: true });
      }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      catCursor.classList.remove('is-visible', 'is-hovering');
    }
  }
  syncCursor();
  finePointerQuery.addEventListener('change', syncCursor);
}

// Scroll Progress
const scrollProgress = document.querySelector('[data-scroll-progress]');
const updateScrollProgress = () => {
  if (!scrollProgress) return;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = maxScroll > 0 ? Math.min(1, window.scrollY / maxScroll) : 0;
  scrollProgress.style.transform = `scaleX(${ratio})`;
};
window.addEventListener('scroll', updateScrollProgress, { passive: true });
window.addEventListener('resize', updateScrollProgress);
updateScrollProgress();

// Section markers and heads scroll trigger
const scrollTargets = document.querySelectorAll(
  '.about-section__marker, .capabilities-section__marker, .projects-section__marker, .experience-section__marker, .contact-section__marker, .capabilities-head, .projects-head, .experience-head, .contact-head'
);

if (!('IntersectionObserver' in window)) {
  scrollTargets.forEach((target) => target.classList.add('is-visible'));
} else {
  // Re-trigger section heading animations every time they enter/leave viewport
  const scrollObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
      } else {
        entry.target.classList.remove('is-visible');
      }
    });
  }, { threshold: 0.15 });
  scrollTargets.forEach((target) => scrollObserver.observe(target));
}

// ─── AURORA CANVAS PARTICLE SYSTEM ──────────────────────────────────────────
// Skipped entirely for reduced-motion users; lighter on coarse-pointer devices;
// pauses when the tab is hidden.
(function initAurora() {
  const canvas = document.getElementById('aurora-canvas');
  if (!canvas || !canvas.getContext) return;
  if (reducedMotionQuery.matches) {
    // Canvas remains visible; reduced motion only affects particle count/glow below
  }
  const ctx = canvas.getContext('2d');
  const isCoarse = coarsePointerQuery.matches;
  const useGlow = !isCoarse && !reducedMotionQuery.matches;

  // Aurora orb colors — neon electric palette
  const COLORS = [
    'rgba(0, 255, 135, ',    // electric green
    'rgba(124, 58, 237, ',   // vivid violet
    'rgba(14, 165, 233, ',   // sky blue
    'rgba(249, 115, 22, ',   // neon orange
    'rgba(236, 72, 153, ',   // hot pink
    'rgba(0, 230, 255, ',    // cyan
    'rgba(180, 255, 80, ',   // lime
  ];

  let W = 0, H = 0;
  let orbs = [];
  let sparks = [];
  let raf;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  // Large slow-drifting orbs
  class Orb {
    constructor() { this.reset(true); }
    reset(fresh) {
      this.x = Math.random() * W;
      this.y = fresh ? Math.random() * H : H + 100;
      this.r = 120 + Math.random() * 200;
      this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      this.alpha = 0.04 + Math.random() * 0.09;
      this.vx = (Math.random() - 0.5) * 0.25;
      this.vy = -(0.12 + Math.random() * 0.2);
      this.life = 0;
      this.maxLife = 600 + Math.random() * 400;
      this.phase = Math.random() * Math.PI * 2;
    }
    update() {
      this.life++;
      this.x += this.vx + Math.sin(this.life * 0.008 + this.phase) * 0.4;
      this.y += this.vy;
      // pulse
      const pulse = 0.7 + 0.3 * Math.sin(this.life * 0.015 + this.phase);
      this.currentAlpha = this.alpha * pulse *
        Math.min(1, this.life / 80) *
        Math.min(1, (this.maxLife - this.life) / 80);
      if (this.life > this.maxLife || this.y < -this.r * 2) this.reset(false);
    }
    draw() {
      const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.r);
      g.addColorStop(0, this.color + this.currentAlpha + ')');
      g.addColorStop(0.5, this.color + (this.currentAlpha * 0.4) + ')');
      g.addColorStop(1, this.color + '0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny spark/firefly particles
  class Spark {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * W;
      this.y = H * 0.3 + Math.random() * H * 0.7;
      this.r = 1 + Math.random() * 2.5;
      this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      this.alpha = 0;
      this.targetAlpha = 0.4 + Math.random() * 0.6;
      this.vx = (Math.random() - 0.5) * 0.6;
      this.vy = -(0.3 + Math.random() * 0.8);
      this.life = 0;
      this.maxLife = 150 + Math.random() * 200;
    }
    update() {
      this.life++;
      this.x += this.vx;
      this.y += this.vy;
      this.alpha = this.targetAlpha *
        Math.min(1, this.life / 30) *
        Math.min(1, (this.maxLife - this.life) / 40);
      if (this.life > this.maxLife) this.reset();
    }
    draw() {
      ctx.fillStyle = this.color + this.alpha + ')';
      if (useGlow) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color + '0.8)';
      }
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Init orbs and sparks (fewer on touch devices)
  const orbCount = isCoarse ? 4 : 7;
  const sparkCount = isCoarse ? 22 : 55;
  for (let i = 0; i < orbCount; i++) orbs.push(new Orb());
  for (let i = 0; i < sparkCount; i++) sparks.push(new Spark());

  // Optional: react to mouse — nearby orbs shift toward cursor (fine pointer only)
  let mx = W / 2, my = H / 2;
  if (!isCoarse) {
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);

    // Draw orbs
    orbs.forEach((orb) => {
      // Subtle mouse attraction (fine pointer only)
      if (!isCoarse) {
        const dx = mx - orb.x, dy = my - orb.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 500 && dist > 0) {
          orb.x += (dx / dist) * 0.08;
          orb.y += (dy / dist) * 0.05;
        }
      }
      orb.update();
      orb.draw();
    });

    // Draw sparks
    sparks.forEach((s) => { s.update(); s.draw(); });

    raf = requestAnimationFrame(tick);
  }

  function start() { if (!raf) raf = requestAnimationFrame(tick); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

  // Pause when tab is hidden — zero cost while backgrounded
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  // Canvas is fixed-position (always in viewport), so no IntersectionObserver needed
  start();
})();

// ─── INTERACTIVE SCRATCH-TO-REVEAL HERO PORTRAIT ─────────────────────────
(function initScratchCard() {
  const wrap = document.getElementById('portrait-scratch-wrap');
  const canvas = document.getElementById('portrait-scratch-canvas');
  const hint = document.getElementById('portrait-scratch-hint');
  const resetBtn = document.getElementById('portrait-scratch-reset');
  if (!wrap || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let isScratching = false;
  let isUnlocked = false;
  let lastX = 0;
  let lastY = 0;
  let checkThrottleTimer = null;
  let dpr = window.devicePixelRatio || 1;
  let cardW = 0;
  let cardH = 0;

  function renderCoating() {
    const rect = wrap.getBoundingClientRect();
    cardW = Math.round(rect.width);
    cardH = Math.round(rect.height);

    // Fallback dimensions if element not yet laid out
    if (cardW === 0 || cardH === 0) {
      cardW = wrap.offsetWidth || 340;
      cardH = wrap.offsetHeight || 480;
    }

    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cardW * dpr);
    canvas.height = Math.round(cardH * dpr);
    canvas.style.width = `${cardW}px`;
    canvas.style.height = `${cardH}px`;
    canvas.style.opacity = '1';

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.globalCompositeOperation = 'source-over';

    // Base dark metallic carbon gradient
    const grad = ctx.createLinearGradient(0, 0, cardW, cardH);
    grad.addColorStop(0, '#262d29');
    grad.addColorStop(0.5, '#1e2320');
    grad.addColorStop(1, '#161917');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cardW, cardH);

    // Diagonal security grid hatch
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = -cardH; i < cardW + cardH; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + cardH, cardH);
      ctx.stroke();
    }

    // Metallic grain flecks
    ctx.fillStyle = 'rgba(238, 232, 220, 0.035)';
    for (let j = 0; j < 350; j++) {
      const rx = Math.random() * cardW;
      const ry = Math.random() * cardH;
      const rw = Math.random() * 2 + 0.5;
      ctx.fillRect(rx, ry, rw, rw);
    }

    // Technical perimeter dashed border
    ctx.strokeStyle = 'rgba(228, 109, 63, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(10, 10, cardW - 20, cardH - 20);
    ctx.setLineDash([]);

    // Corner registration crosshairs
    const corners = [
      [18, 18],
      [cardW - 18, 18],
      [18, cardH - 18],
      [cardW - 18, cardH - 18]
    ];
    ctx.strokeStyle = '#e46d3f';
    ctx.lineWidth = 1.5;
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5);
      ctx.stroke();
    });

    // Technical watermark typography
    ctx.font = '600 8px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(255, 135, 84, 0.7)';
    ctx.fillText('SECURITY FOIL // CLASSIFIED', 24, 28);
    ctx.textAlign = 'right';
    ctx.fillText('REF: PORTRAIT-001', cardW - 24, 28);

    // Center watermark lock/sparkle badge
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(238, 232, 220, 0.2)';
    ctx.font = '700 24px "Manrope", sans-serif';
    ctx.fillText('✦ ✦ ✦', cardW / 2, cardH / 2 - 12);
    ctx.font = '700 11px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(238, 232, 220, 0.32)';
    ctx.fillText('[ SCRATCH SURFACE TO DECODE ]', cardW / 2, cardH / 2 + 14);

    // Bottom spec note
    ctx.font = '500 7.5px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(148, 183, 198, 0.4)';
    ctx.fillText('JAUSH D’SOUZA // PORTRAIT 001', cardW / 2, cardH - 20);

    ctx.restore();

    canvas.style.display = 'block';
    canvas.style.opacity = '1';
    scratchCount = 0;
    isUnlocked = false;
    wrap.classList.remove('is-unlocked', 'is-scratching');
  }

  // Create scratch particle sparks
  function spawnScratchSpark(x, y) {
    const spark = document.createElement('div');
    spark.className = 'scratch-spark';
    const size = Math.random() * 4 + 3;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 22 + 10;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    spark.style.cssText = `
      position: absolute;
      left: ${x}px;
      top: ${y}px;
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${Math.random() > 0.4 ? '#ff8754' : '#eee8dc'};
      box-shadow: 0 0 6px #ff8754;
      pointer-events: none;
      z-index: 10;
      transition: transform 0.4s cubic-bezier(0.1, 0.8, 0.3, 1), opacity 0.4s ease;
      transform: translate(0, 0) scale(1);
    `;
    wrap.appendChild(spark);
    requestAnimationFrame(() => {
      spark.style.transform = `translate(${dx}px, ${dy}px) scale(0)`;
      spark.style.opacity = '0';
    });
    setTimeout(() => spark.remove(), 420);
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    let clientX = e.clientX;
    let clientY = e.clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    }

    return {
      x: (clientX !== undefined ? clientX : 0) - rect.left,
      y: (clientY !== undefined ? clientY : 0) - rect.top
    };
  }

  let scratchCount = 0;

  function scratch(x, y) {
    if (isUnlocked) return;

    if (canvas.width === 0 || canvas.height === 0 || cardW === 0) {
      renderCoating();
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(48, Math.min(68, cardW * 0.15));

    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    lastX = x;
    lastY = y;
    scratchCount++;

    if (Math.random() > 0.3) spawnScratchSpark(x, y);

    scheduleCheck();
  }

  function scheduleCheck() {
    if (checkThrottleTimer || isUnlocked) return;
    checkThrottleTimer = setTimeout(() => {
      checkThrottleTimer = null;
      checkScratchedPercentage();
    }, 80);
  }

  function checkScratchedPercentage() {
    if (isUnlocked) return;
    try {
      const cw = canvas.width;
      const ch = canvas.height;
      if (cw === 0 || ch === 0) return;
      const imgData = ctx.getImageData(0, 0, cw, ch);
      const data = imgData.data;
      const step = 8 * 4; // Sample every 8th pixel
      let transparentCount = 0;
      let totalSamples = 0;

      for (let i = 3; i < data.length; i += step) {
        totalSamples++;
        if (data[i] < 180) { // Count any pixel that is translucent/cleared
          transparentCount++;
        }
      }

      const ratio = transparentCount / totalSamples;
      // Auto unlock when 50% of the surface area is scratched
      if (ratio >= 0.50) {
        unlockCard();
      }
    } catch (err) {
      // Fallback
    }
  }

  function unlockCard() {
    if (isUnlocked) return;
    isUnlocked = true;
    wrap.classList.add('is-unlocked');

    // Fade out canvas and clear completely to reveal full card
    canvas.style.transition = 'opacity 0.4s ease';
    canvas.style.opacity = '0';
    setTimeout(() => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.display = 'none';
    }, 400);

    // Particle burst celebration
    for (let k = 0; k < 24; k++) {
      setTimeout(() => {
        spawnScratchSpark(
          Math.random() * (cardW || 380),
          Math.random() * (cardH || 260)
        );
      }, k * 20);
    }
  }

  function onStart(e) {
    if (isUnlocked) return;
    if (e.type === 'touchstart') e.preventDefault();
    if (e.target && e.target.setPointerCapture && e.pointerId !== undefined) {
      try { e.target.setPointerCapture(e.pointerId); } catch (_) { }
    }
    isScratching = true;
    wrap.classList.add('is-scratching');
    const pos = getPos(e);
    lastX = pos.x;
    lastY = pos.y;
    scratch(pos.x, pos.y);
  }

  function onMove(e) {
    if (!isScratching || isUnlocked) return;
    if (e.type === 'touchmove') e.preventDefault();
    const pos = getPos(e);
    scratch(pos.x, pos.y);
  }

  function onEnd(e) {
    if (!isScratching) return;
    if (e && e.target && e.target.releasePointerCapture && e.pointerId !== undefined) {
      try { e.target.releasePointerCapture(e.pointerId); } catch (_) { }
    }
    isScratching = false;
    if (!isUnlocked) checkScratchedPercentage();
  }

  // Bind via Pointer Events when available (covers mouse + touch in one path);
  // legacy mouse/touch fallback only for browsers without PointerEvent.
  if ('PointerEvent' in window) {
    canvas.addEventListener('pointerdown', onStart, { passive: false });
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  } else {
    canvas.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    canvas.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
  }

  // Click on hint pill unlocks card directly
  if (hint) {
    hint.addEventListener('click', () => {
      if (!isUnlocked) unlockCard();
    });
  }

  // Keyboard accessibility
  wrap.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isUnlocked) {
      e.preventDefault();
      unlockCard();
    }
  });

  // Reset button
  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      renderCoating();
    });
  }

  // ResizeObserver ensures canvas re-renders as soon as element has dimensions
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          if (!isUnlocked && (cardW !== Math.round(entry.contentRect.width) || cardH !== Math.round(entry.contentRect.height))) {
            renderCoating();
          }
        }
      }
    });
    ro.observe(wrap);
  }

  // IntersectionObserver ensures render when scrolled into view
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !isUnlocked) {
          renderCoating();
        }
      });
    }, { threshold: 0.1 });
    io.observe(wrap);
  }

  // Setup initial render
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderCoating);
  } else {
    setTimeout(renderCoating, 100);
  }
})();

