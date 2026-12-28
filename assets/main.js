{
  const $ = s => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const make = (parent, tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  };

  // The signal line: starts at the dot of "Why?", moves to the right-hand rail, and ends at the contact heading.
  const svg = $('#signal');
  let live, head, nodes = [], total = 0, endY = 0, bendY = 0, drawn = 0, ticking = false;

  function layout() {
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
    const W = document.documentElement.clientWidth;
    const rail = W - parseFloat(getComputedStyle($('.band')).paddingRight) / 2;
    const d = box($('#dot')), x0 = d.x + d.w / 2, y0 = d.y + d.h / 2;
    const bend = Math.max(0, Math.min(24, (rail - x0) / 2)), y1 = y0 + d.h / 2 + 34;
    const heads = [...document.querySelectorAll('[data-node]')].map(h => {
      const b = box(h), first = parseFloat(getComputedStyle(h).lineHeight);
      return { y: b.y + first / 2, bg: getComputedStyle(h.closest('.band')).backgroundColor };
    });
    endY = heads.at(-1).y;
    bendY = y1 + bend;
    const path = `M${x0} ${y0}V${y1 - bend}Q${x0} ${y1} ${x0 + bend} ${y1}H${rail - bend}Q${rail} ${y1} ${rail} ${bendY}V${endY}`;

    svg.replaceChildren();
    svg.setAttribute('width', W);
    svg.setAttribute('height', endY + 20);
    make(svg, 'path', { class: 'track', d: path });
    for (const el of document.querySelectorAll('[data-branch]')) {
      const b = box(el), y = b.y + b.h / 2;
      make(svg, 'path', { class: 'live', d: `M${b.x + b.w} ${y}H${rail}` });
    }
    live = make(svg, 'path', { class: 'live', d: path });
    total = live.getTotalLength();
    live.setAttribute('stroke-dasharray', `${total} ${total}`);
    nodes = heads.map(h => {
      const c = make(svg, 'circle', { class: 'node', cx: rail, cy: h.y, r: 7 });
      c.style.setProperty('--bg', h.bg);
      return { c, y: h.y };
    });
    head = make(svg, 'circle', { class: 'head', r: 6 });
    if (still) drawn = total;
    paint();
    tick();
  }

  // How much of the line should be drawn for the current scroll position.
  const goal = () => {
    if (still) return total;
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const y = atEnd ? endY : Math.min(endY, Math.max(bendY, scrollY + innerHeight * .62));
    return total - (endY - y);
  };
  function paint() {
    live.setAttribute('stroke-dashoffset', total - drawn);
    const p = live.getPointAtLength(drawn);
    head.setAttribute('cx', p.x); head.setAttribute('cy', p.y);
    for (const n of nodes) n.c.classList.toggle('on', drawn >= total - (endY - n.y) - 1);
  }
  function step() {
    const gap = goal() - drawn;
    drawn = Math.abs(gap) < .5 ? goal() : drawn + gap * .11;
    paint();
    ticking = Math.abs(gap) >= .5;
    if (ticking) requestAnimationFrame(step);
  }
  function tick() { if (!ticking) { ticking = true; requestAnimationFrame(step); } }

  // The five protocol wires, joining at the gateway.
  const wires = $('#wires');
  function wire() {
    const w = wires.clientWidth, h = wires.clientHeight, row = h / 5;
    wires.setAttribute('viewBox', `0 0 ${w} ${h}`);
    wires.replaceChildren();
    for (let i = 0; i < 5; i++) {
      const y = row * (i + .5), d = `M0 ${y}C${w * .55} ${y} ${w * .45} ${h / 2} ${w} ${h / 2}`;
      make(wires, 'path', { d });
      make(wires, 'path', { d, class: 'p', pathLength: 100 }).style.animationDelay = `${-[0, 1.9, .8, 2.6, 1.3][i]}s`;
    }
  }

  const resize = new ResizeObserver(() => { wire(); layout(); });
  resize.observe(document.body);
  addEventListener('scroll', tick, { passive: true });

  $('#copy').addEventListener('click', async () => {
    const address = $('#mail').textContent;
    try { await navigator.clipboard.writeText(address); $('#said').textContent = 'Copied'; }
    catch { getSelection().selectAllChildren($('#mail')); $('#said').textContent = 'Selected. Press copy on your keyboard.'; }
  });

  // The drum kit. Every sound is made in the browser, so there are no audio files.
  let audio, noise;
  function hit(name) {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      noise = audio.createBuffer(1, audio.sampleRate * 1.5, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    audio.resume();
    const t = audio.currentTime;
    const fade = (level, length) => {
      const g = audio.createGain();
      g.gain.setValueAtTime(level, t);
      g.gain.exponentialRampToValueAtTime(.001, t + length);
      g.connect(audio.destination);
      return g;
    };
    const skin = (from, to, level, length) => {
      const o = audio.createOscillator();
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + length * .6);
      o.connect(fade(level, length)); o.start(t); o.stop(t + length);
    };
    const hiss = (above, level, length) => {
      const n = audio.createBufferSource(), f = audio.createBiquadFilter();
      n.buffer = noise; f.type = 'highpass'; f.frequency.value = above;
      n.connect(f).connect(fade(level, length)); n.start(t); n.stop(t + length);
    };
    ({
      kick: () => skin(140, 42, .9, .45),
      snare: () => { skin(220, 150, .35, .14); hiss(1500, .4, .2); },
      tomHigh: () => skin(230, 150, .6, .32),
      tomMid: () => skin(180, 115, .6, .38),
      tomLow: () => skin(125, 75, .7, .5),
      hat: () => hiss(8000, .28, .08),
      ride: () => hiss(6500, .2, .6),
      crash: () => hiss(4200, .32, 1.3),
    })[name]();
  }
  for (const piece of document.querySelectorAll('#kit g')) {
    piece.setAttribute('role', 'button');
    piece.setAttribute('tabindex', '0');
    const play = () => {
      hit(piece.dataset.d);
      if (!still) piece.animate([{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
    };
    // A mouse plays on press; touch waits for the tap, because phones only allow sound then.
    piece.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') play(); });
    piece.addEventListener('click', e => { if (e.pointerType !== 'mouse') play(); });
    piece.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } });
  }
}
