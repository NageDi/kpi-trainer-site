'use strict';
/* Движение при прокрутке (GSAP ScrollTrigger), полоса прогресса, наклон карточек. */
(() => {
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

const progress = $('#progress');
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX(' + (max > 0 ? scrollY / max : 0) + ')';
};
addEventListener('scroll', onScroll, {passive: true});
onScroll();

if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

/* объёмный наклон за курсором */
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
  tilt($('#quiz'), 4);
  tilt($('.chat'), 9);
  tilt($('.calc'), 3);
  const plans = $('#plans .plan-list');
  const tiltPlans = () => plans.querySelectorAll('li:not(.tilt)').forEach(card => tilt(card, 10));
  tiltPlans();
  new MutationObserver(tiltPlans).observe(plans, {childList: true});
}

if (!window.gsap || !window.ScrollTrigger) return;
gsap.registerPlugin(ScrollTrigger);

/* первый экран уезжает вглубь */
const leave = {trigger: '#hero', start: 'top top+=64', end: 'bottom 20%', scrub: true};
gsap.to('.hero-text', {y: -90, opacity: .1, scale: .94, transformOrigin: '0 50%', ease: 'none', scrollTrigger: leave});
gsap.to('#quiz', {y: 60, ease: 'none', scrollTrigger: {...leave}});

/* бегущая строка разделов едет вместе с прокруткой */
gsap.fromTo('.marquee .track', {xPercent: 0}, {xPercent: -30, ease: 'none', scrollTrigger: {trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: .5}});

/* фото карьера раскрывается из рамки */
gsap.fromTo('.pb-frame', {clipPath: 'inset(18% 16% 18% 16% round 28px)'},
  {clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: {trigger: '.pb-frame', start: 'top 92%', end: 'top 22%', scrub: true}});
gsap.fromTo('.pb-frame img', {yPercent: -9, scale: 1.18}, {yPercent: 9, scale: 1.04, ease: 'none', scrollTrigger: {trigger: '.pb-frame', start: 'top bottom', end: 'bottom top', scrub: true}});
gsap.fromTo('.pb-title', {xPercent: 14, opacity: 0}, {xPercent: 0, opacity: 1, ease: 'none', scrollTrigger: {trigger: '.pb-frame', start: 'top 70%', end: 'top 15%', scrub: true}});

/* заголовки разделов поднимаются из глубины */
$$('main h2').forEach(title => gsap.from(title, {y: 70, rotationX: -55, opacity: 0, transformPerspective: 700, transformOrigin: '50% 100%', duration: 1, ease: 'power4.out',
  scrollTrigger: {trigger: title, start: 'top 90%', once: true}}));

const bars = $$('.map li'), tabs = $$('#route button'), screen = $('#screen');
let shown = 0;
function showMode(i) {
  if (i === shown) return;
  shown = i;
  tabs[i].click();
  gsap.fromTo(screen, {rotationY: 75, x: 40, opacity: 0, transformPerspective: 800}, {rotationY: 0, x: 0, opacity: 1, duration: .55, ease: 'power3.out', overwrite: true});
}
const media = gsap.matchMedia();
/* компьютер: разделы и режимы закрепляются, прокрутка «проигрывает» их по шагам */
media.add('(min-width: 981px) and (min-height: 700px)', () => {
  gsap.fromTo(bars, {x: 160, opacity: 0, '--grow': 0}, {x: 0, opacity: 1, '--grow': 1, stagger: .5, duration: 1, ease: 'power2.out',
    scrollTrigger: {trigger: '#courses', start: 'top top+=64', end: '+=110%', scrub: .4, pin: true}});
  ScrollTrigger.create({trigger: '#bot', start: 'top top+=64', end: '+=200%', pin: true,
    onUpdate: s => showMode(Math.min(3, Math.floor(s.progress * 4)))});
});
media.add('(max-width: 980px), (max-height: 699px)', () => {
  bars.forEach(bar => gsap.fromTo(bar, {x: 60, opacity: 0, '--grow': 0}, {x: 0, opacity: 1, '--grow': 1, duration: .8, ease: 'power2.out', scrollTrigger: {trigger: bar, start: 'top 94%', once: true}}));
});

/* тарифы разворачиваются, калькулятор выезжает */
gsap.from('#plans .plan-list', {rotationX: 38, y: 120, scale: .86, opacity: 0, transformPerspective: 1000, ease: 'none',
  scrollTrigger: {trigger: '#plans .sub', start: 'top 80%', end: '+=320', scrub: .4}});
gsap.from('.calc', {rotationX: 26, y: 100, opacity: 0, transformPerspective: 1100, duration: 1.1, ease: 'power3.out',
  scrollTrigger: {trigger: '.calc', start: 'top 92%', once: true}});
gsap.from('#faq details', {x: 80, opacity: 0, stagger: .08, duration: .7, ease: 'power3.out', scrollTrigger: {trigger: '#faq', start: 'top 75%', once: true}});

addEventListener('load', () => ScrollTrigger.refresh());
document.addEventListener('site:language', () => ScrollTrigger.refresh());
})();
