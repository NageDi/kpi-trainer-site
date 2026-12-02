'use strict';

(() => {
  const root = document.documentElement;
  let language = 'ru';
  try {
    if (localStorage.getItem('agmk-lang') === 'uz') language = 'uz';
    if (localStorage.getItem('agmk-theme') === 'light') root.dataset.theme = 'light';
  } catch {}

  const buttons = document.querySelectorAll('[data-lang]');
  function setLanguage(next) {
    root.lang = next;
    try { localStorage.setItem('agmk-lang', next); } catch {}
    document.querySelectorAll('[data-legal-lang]').forEach(node => {
      node.hidden = node.dataset.legalLang !== next;
    });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lang === next)));
    document.querySelector('.language').setAttribute('aria-label', next === 'uz' ? 'Sayt tili' : 'Язык сайта');
    document.title = document.querySelector('article:not([hidden]) h1').textContent + ' · ПрофНавигатор';
    Site.renderDetails();
  }

  buttons.forEach(button => button.addEventListener('click', () => setLanguage(button.dataset.lang)));
  setLanguage(language);
})();
