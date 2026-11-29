/* Motor de la presentación: escenario escalado, pasos, figuras, vista de presentador y PDF.
 *
 * Teclas: → ␣ PgDn avanzan (paso o diapositiva) · ← PgUp retroceden · Inicio/Fin · O lista · P presentador · F pantalla completa
 * URL:    index.html?print  → todas las diapositivas apiladas con todos los pasos visibles (se exporta a PDF)
 *         index.html?presenter → notas del orador, siguiente diapositiva y reloj, sincronizado con la ventana principal
 */
(() => {
  'use strict';
  const params = new URLSearchParams(location.search);
  const PRINT = params.has('print');
  const PRESENTER = params.has('presenter');
  const ALLSTEPS = params.has('allsteps');   // solo para revisar: muestra la diapositiva con todos sus pasos
  const root = document.documentElement;
  root.classList.add('js');
  if (PRINT) root.classList.add('print');
  if (PRESENTER) document.body.classList.add('presenter');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SEMINAR = document.body.dataset.seminar || 'Seminario I';
  const CHAN = document.body.dataset.chan || 'lightmatter-seminario-1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const stage = $('#stage');
  const slides = $$('.slide');
  const total = slides.length;
  const figs = {};                 // registro: nombre → fábrica
  const instances = new Map();     // elemento → instancia
  let cur = -1, step = 0;

  /* ───────── API para las figuras ───────── */
  const LM = (window.LM = {
    PRINT, REDUCE, $, $$,
    fig(name, factory) { figs[name] = factory; },
    state: () => ({ i: cur, step }),
  });

  /* ───────── Matemáticas ───────── */
  function typeset() {
    if (!window.renderMathInElement) return;
    const macros = {
      '\\eone': '\\textcolor{#62c0ff}{\\varepsilon_1}',
      '\\etwo': '\\textcolor{#ffb44f}{\\varepsilon_2}',
      '\\ehat': '\\hat{\\varepsilon}',
      '\\Nhat': '\\hat{N}',
      '\\chihat': '\\hat{\\chi}',
      '\\sighat': '\\hat{\\sigma}',
      '\\nn': '\\textcolor{#62c0ff}{n}',
      '\\kk': '\\textcolor{#ff7f6e}{k}',
      '\\vb': '\\mathbf',
      '\\pv': '\\mathcal{P}\\!\\!',
      '\\wn': '\\tilde{\\nu}',
    };
    renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
      ],
      macros, trust: true, strict: false, throwOnError: false,
    });
  }

  /* ───────── Pasos ───────── */
  const slideSteps = slides.map((sl) => {
    let n = 0;
    const els = $$('.step', sl);
    els.forEach((el) => {
      const d = el.dataset.step;
      if (d !== undefined) { n = Math.max(n, +d); el._k = +d; } else { n += 1; el._k = n; }
    });
    return { els, max: els.reduce((m, e) => Math.max(m, e._k), 0) };
  });

  function applySteps(i, s) {
    const { els } = slideSteps[i];
    const sl = slides[i];
    els.forEach((el) => {
      const on = el._k <= s;
      el.classList.toggle('on', on);
      el.classList.toggle('past', el._k < s);
    });
    sl.dataset.step = s;
    sl.dispatchEvent(new CustomEvent('step', { detail: { step: s, max: slideSteps[i].max } }));
  }

  /* ───────── Figuras ───────── */
  function mountFigures(sl) {
    $$('[data-fig]', sl).forEach((el) => {
      if (instances.has(el)) return;
      const f = figs[el.dataset.fig];
      if (!f) { console.warn('figura sin registrar:', el.dataset.fig); return; }
      const inst = f(el, { slide: sl, PRINT, REDUCE, LM }) || {};
      instances.set(el, inst);
    });
  }
  const enterFigures = (sl) => $$('[data-fig]', sl).forEach((el) => instances.get(el)?.enter?.());
  const leaveFigures = (sl) => $$('[data-fig]', sl).forEach((el) => instances.get(el)?.leave?.());

  /* ───────── Navegación ───────── */
  function show(i, s = 0, silent = false) {
    i = Math.max(0, Math.min(total - 1, i));
    s = ALLSTEPS ? slideSteps[i].max : Math.max(0, Math.min(slideSteps[i].max, s));
    if (i !== cur) {
      const prev = cur >= 0 ? slides[cur] : null;
      if (prev) {
        leaveFigures(prev);
        prev.classList.remove('active');
        prev.classList.add('leaving');
        setTimeout(() => prev.classList.remove('leaving'), 260);
      }
      cur = i;
      const sl = slides[i];
      mountFigures(sl);
      sl.classList.remove('leaving');
      sl.classList.add('active');
      enterFigures(sl);
      document.title = `${i + 1}/${total} · ${sl.dataset.title || SEMINAR} · Lightmatter`;
      const bar = $('#stage .bar'); if (bar) bar.style.transform = `scaleX(${(i + 1) / total})`;
      if (!silent) history.replaceState(null, '', `#${i + 1}`);
      markOverview();
    }
    step = s;
    applySteps(i, s);
    broadcast();
  }

  const next = () => {
    if (step < slideSteps[cur].max) show(cur, step + 1);
    else if (cur < total - 1) show(cur + 1, 0);
  };
  const prev = () => {
    if (step > 0) show(cur, step - 1);
    else if (cur > 0) show(cur - 1, slideSteps[cur - 1].max);
  };

  /* ───────── Escala del escenario ───────── */
  function fit() {
    if (PRINT) return;
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  }
  addEventListener('resize', fit);

  /* ───────── Pie de página en cada diapositiva ───────── */
  slides.forEach((sl, i) => {
    if (sl.classList.contains('cover')) return;
    const f = document.createElement('div');
    f.className = 'foot';
    f.innerHTML = `<span>${SEMINAR} · Golfredo Pérez Fernández · ULA</span><span>${i + 1} / ${total}</span>`;
    sl.appendChild(f);
  });
  const bar = document.createElement('div'); bar.className = 'bar'; stage.appendChild(bar);

  /* ───────── Lista de diapositivas ───────── */
  const ov = document.createElement('div');
  ov.id = 'overview';
  ov.innerHTML = '<h3>Diapositivas</h3><ol>' + slides.map((sl, i) =>
    `<li><button data-i="${i}"><span class="n">${i + 1}</span><span>${sl.dataset.title || '—'}</span></button></li>`).join('') + '</ol>';
  document.body.appendChild(ov);
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) { show(+b.dataset.i, 0); ov.classList.remove('open'); }
    else if (e.target === ov) ov.classList.remove('open');
  });
  function markOverview() { $$('#overview button').forEach((b) => b.classList.toggle('cur', +b.dataset.i === cur)); }

  const help = document.createElement('div');
  help.id = 'help'; help.textContent = '← → avanzar · O lista · P presentador · F pantalla completa';
  document.body.appendChild(help);

  /* ───────── Vista de presentador (otra ventana, mismo canal) ───────── */
  let chan = null;
  try { chan = new BroadcastChannel(CHAN); } catch (_) { /* sin canal */ }
  function broadcast() { chan?.postMessage({ type: 'state', i: cur, s: step }); }
  chan?.addEventListener('message', (ev) => {
    const m = ev.data;
    if (PRESENTER && m.type === 'state') presenterRender(m.i, m.s);
    if (!PRESENTER && m.type === 'cmd') { if (m.cmd === 'next') next(); else if (m.cmd === 'prev') prev(); else if (m.cmd === 'hello') broadcast(); }
  });

  const pres = document.createElement('div');
  pres.id = 'presenter';
  pres.innerHTML = `<div class="top"><span class="where"></span><span class="clock">00:00</span></div>
    <div><div class="now"></div><div class="txt"></div></div>
    <div><div class="next"></div><div class="btns" style="margin-top:14px"><button data-c="prev">← anterior</button><button data-c="next">siguiente →</button><button data-c="reset">reiniciar reloj</button></div></div>`;
  document.body.appendChild(pres);
  let t0 = Date.now();
  function presenterRender(i, s) {
    const sl = slides[i];
    $('.where', pres).textContent = `diapositiva ${i + 1} de ${total} · paso ${s}/${slideSteps[i].max}`;
    $('.now', pres).textContent = sl.dataset.title || '';
    const n = $('.notes', sl);
    $('.txt', pres).innerHTML = n ? n.innerHTML : '<p class="mute">Sin notas.</p>';
    const nx = slides[i + 1];
    $('.next', pres).textContent = nx ? `siguiente: ${nx.dataset.title}` : 'fin de la presentación';
  }
  pres.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-c]'); if (!b) return;
    if (b.dataset.c === 'reset') t0 = Date.now(); else chan?.postMessage({ type: 'cmd', cmd: b.dataset.c });
  });
  if (PRESENTER) {
    setInterval(() => {
      const d = Math.floor((Date.now() - t0) / 1000);
      $('.clock', pres).textContent = `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
    }, 500);
    chan?.postMessage({ type: 'cmd', cmd: 'hello' });
    addEventListener('keydown', (e) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); chan?.postMessage({ type: 'cmd', cmd: 'next' }); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); chan?.postMessage({ type: 'cmd', cmd: 'prev' }); }
    });
  }

  /* ───────── Entradas ───────── */
  addEventListener('keydown', (e) => {
    if (PRESENTER || PRINT) return;
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': case 'Enter': e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'PageUp': case 'Backspace': e.preventDefault(); prev(); break;
      case 'Home': e.preventDefault(); show(0, 0); break;
      case 'End': e.preventDefault(); show(total - 1, slideSteps[total - 1].max); break;
      case 'o': case 'O': case 'Escape': ov.classList.toggle('open', e.key !== 'Escape' ? !ov.classList.contains('open') : false); break;
      case 'p': case 'P': window.open(location.pathname + '?presenter', 'lm-presenter', 'width=1100,height=800'); break;
      case 'f': case 'F': if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen?.(); break;
    }
  });
  stage.addEventListener('click', (e) => {
    if (PRINT) return;
    if (e.target.closest('.interactive, button, input, a, [data-drag], .no-advance')) return;
    next();
  });
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) show(n - 1, 0, true); });

  /* ───────── Arranque ───────── */
  function boot() {
    typeset();
    fit();
    if (PRINT) {
      slides.forEach((sl, i) => { mountFigures(sl); applySteps(i, slideSteps[i].max); });
      slides.forEach((sl) => enterFigures(sl));
      return;
    }
    if (PRESENTER) {
      slides.forEach((sl, i) => applySteps(i, 0));
      presenterRender(0, 0);
      return;
    }
    const n = parseInt(location.hash.slice(1), 10);
    show(n ? n - 1 : 0, 0, true);
    help.classList.add('show'); setTimeout(() => help.classList.remove('show'), 4500);
  }
  const ready = document.fonts?.ready ?? Promise.resolve();
  Promise.race([ready, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    // las figuras se registran en figs.js, que se carga antes de este archivo
    boot();
  });
})();
