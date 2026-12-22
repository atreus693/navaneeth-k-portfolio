// One setting for the canvas, scroll entrances, and decorative motion.
const portfolioMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.querySelector('#motion');
  const active = new Set();
  let paused = reduced.matches;
  try { paused ||= localStorage.getItem('nk:motion') === 'paused'; } catch {}
  function apply() {
    document.documentElement.classList.toggle('motion-off', paused);
    document.body.classList.toggle('paused', paused);
    toggle.title = paused ? 'Play motion' : 'Pause motion';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
    if (paused) active.forEach(animation => animation.cancel());
    document.dispatchEvent(new Event('motionchange'));
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('nk:motion', paused ? 'paused' : 'play'); } catch {}
    apply();
  });
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    try { paused ||= localStorage.getItem('nk:motion') === 'paused'; } catch {}
    apply();
  });
  apply();

  const ease = 'cubic-bezier(.16, .82, .23, 1)';
  function animate(node, frames, duration, delay = 0, easing = ease) {
    if (paused || !node?.animate) return;
    const animation = node.animate(frames, {duration, delay, easing, fill:'backwards'});
    active.add(animation);
    animation.onfinish = animation.oncancel = () => active.delete(animation);
    return animation;
  }
  function rise(node, delay = 0, distance = 25) {
    return animate(node, [
      {opacity:0, transform:'translateY('+distance+'px)'},
      {opacity:1, transform:'none'}
    ], 680, delay);
  }

  // Measure the real glyph widths so the caret stays with a proportional font.
  function typeTitle() {
    const title = document.querySelector('.title-text');
    const range = document.createRange();
    const node = title.firstChild;
    range.setStart(node, 0);
    const widths = Array.from({length:node.length+1}, (_, i) => {
      range.setEnd(node, i);
      return range.getBoundingClientRect().width;
    });
    const width = widths.at(-1);
    if (!width) return;
    const steps = 'steps(1, end)';
    const clip = widths.map(w => ({clipPath:'inset(-10% '+(100-w/width*100)+'% -10% -3%)', easing:steps}));
    const caret = widths.map(w => ({transform:'translateX('+(w-width)+'px)', easing:steps}));
    animate(title, clip, 900, 320, 'linear');
    animate(document.querySelector('.cursor'), caret, 900, 320, 'linear');
  }

  function introduction() {
    rise(document.querySelector('.available'), 0, 12);
    const name = document.querySelector('h1');
    animate(name, [
      {opacity:0, transform:'translateY(.43em)', clipPath:'inset(0 -12% 92% -12%)', filter:'blur(8px)'},
      {opacity:1, transform:'none', clipPath:'inset(-10% -12% -12% -12%)', filter:'blur(0px)'}
    ], 810, 60);
    animate(name.querySelector('span'), [
      {opacity:0, textShadow:'0 0 0 transparent'},
      {opacity:1, textShadow:'0 0 .4em #36dfff', offset:.47},
      {opacity:1, textShadow:'0 0 0 transparent'}
    ], 840, 410);
    typeTitle();
    rise(document.querySelector('.lead'), 350, 17);
    document.querySelectorAll('.intro .actions a, .social a').forEach((el,i)=>rise(el, 440+i*70, 13));
    animate(document.querySelector('.globe'), [
      {opacity:0, transform:'scale(.84) translateY(6%)'},
      {opacity:1, transform:'none'}
    ], 1320);
    rise(document.querySelector('.globe-controls'), 670, 12);
  }
  function animateCard(card) {
    const image = card.querySelector('img');
    if (image) animate(image, [
      {opacity:0,transform:'translateY(24%) rotateX(12deg) scale(.91)'},
      {opacity:1,transform:'none'}
    ], 900);
    card.querySelectorAll('.ticks i').forEach((dot,i)=>{
      animate(dot, [
        {opacity:0,transform:'scale(0)'},
        {opacity:1,transform:'scale(1.5)',offset:.48},
        {opacity:1,transform:'scale(1)'}
      ], 500, 90+i*150, 'ease-out');
    });
    const graph = card.querySelector('.graph');
    if (graph) {
      const length = graph.getTotalLength();
      animate(graph, [
        {strokeDasharray:String(length),strokeDashoffset:length},
        {strokeDasharray:String(length),strokeDashoffset:0}
      ], 1200, 40, 'cubic-bezier(.37,.1,.19,1)');
      rise(card.querySelector('circle'), 800, 8);
    }
  }

  // Reveal in reading order. Long sections are observed in small groups on mobile.
  const reveals = new Map();
  function watch(selector, fn) {
    document.querySelectorAll(selector).forEach((el, i) => reveals.set(el, () => fn(el,i)));
  }
  watch('.intro', introduction);
  watch('.section-head, #experience h2, .bio > *, .details h3, #contact .wrap > *', el => rise(el));
  watch('.project', (el, i) => {
    rise(el, matchMedia('(min-width:951px)').matches ? 85*i : 0, 38);
    animateCard(el);
  });
  watch('.history article', el => {
    rise(el.querySelector('div'), 100);
    animate(el.querySelector('svg'), [{transform:'scale(.45)',opacity:0},{transform:'scale(1)',opacity:1}],560);
    el.classList.add('traced');
  });
  watch('.tools', el => Array.from(el.children).forEach((chip,i)=>rise(chip, i*52, 14)));
  watch('.certs li', (el,i) => rise(el, i*65, 20));
  watch('.orbit-field', el => el.classList.add('in-view'));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        if (!paused && !el.contains(document.activeElement)) reveals.get(el)();
        reveals.delete(el);
      }
    }, {rootMargin:'0px 0px -3% 0px',threshold:0.04});
    reveals.forEach((_, el) => observer.observe(el));
  }

  // Subtle perspective follows the pointer inside the project artwork only.
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  document.querySelectorAll('.project').forEach(card => {
    const art = card.querySelector('.art');
    const panel = art.querySelector('img, .mini');
    card.addEventListener('pointerenter', () => {
      if (fine.matches && !paused) animateCard(card);
    });
    card.addEventListener('pointermove', e => {
      if (paused || !fine.matches) return;
      const b=card.getBoundingClientRect();
      const x=(e.clientX-b.left)/b.width, y=(e.clientY-b.top)/b.height;
      panel.style.rotate=(.5-y)+' '+(x-.5)+' 0 '+(10*Math.hypot(x-.5,y-.5))+'deg';
      art.style.setProperty('--light-x', (x*100)+'%');
      art.style.setProperty('--light-y', (y*100)+'%');
    });
    const clear = () => { panel.style.rotate=''; };
    card.addEventListener('pointerleave', clear);
    document.addEventListener('motionchange', clear);
  });
  document.querySelectorAll('.timeline .events button').forEach(button=>{
    button.addEventListener('click', () => rise(document.querySelector('.timeline [aria-live]'),0,9));
  });
  return { get paused() { return paused; } };
})();
