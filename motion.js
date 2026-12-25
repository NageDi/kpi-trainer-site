'use strict';
/* Объёмный наклон карточек за курсором и счёт чисел при появлении. */
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const tilt = (card, power) => {
    card.classList.add('tilt');
    card.addEventListener('pointermove', e => {
      const box = card.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - .5, y = (e.clientY - box.top) / box.height - .5;
      card.style.transform = `perspective(1100px) rotateX(${-y * power}deg) rotateY(${x * power}deg) translateZ(8px)`;
      card.style.setProperty('--mx', (x + .5) * 100 + '%');
      card.style.setProperty('--my', (y + .5) * 100 + '%');
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  };
  tilt(document.querySelector('#quiz'), 4);
  tilt(document.querySelector('.chat'), 9);
  tilt(document.querySelector('.calc'), 3);
  const plans = document.querySelector('#plans .plan-list');
  const tiltPlans = () => plans.querySelectorAll('li:not(.tilt)').forEach(card => tilt(card, 10));
  tiltPlans();
  new MutationObserver(tiltPlans).observe(plans, {childList: true});
}

if (!('IntersectionObserver' in window)) return;
const count = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  count.unobserve(entry.target);
  const node = entry.target.firstChild, total = Number(node.data), from = performance.now();
  (function step(now) {
    const k = Math.min(1, Math.max(0, (now - from) / 900));
    node.data = String(Math.round(total * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  })(from);
}));
document.querySelectorAll('.map b').forEach(number => count.observe(number));
})();
