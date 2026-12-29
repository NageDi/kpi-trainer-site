'use strict';
/* Поведение главной страницы: язык, тема, меню, демотест, экраны бота, калькулятор. */
(() => {
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const root = document.documentElement;
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};

let language = store.get('agmk-lang') === 'uz' ? 'uz' : 'ru';
const linkLanguage = new URLSearchParams(location.search).get('lang');
if (linkLanguage === 'ru' || linkLanguage === 'uz') language = linkLanguage;
const tr = ru => language === 'uz' && Object.prototype.hasOwnProperty.call(uz, ru) ? uz[ru] : ru;

/* Тексты из разметки запоминаем по-русски, чтобы переключать язык без перезагрузки. */
const staticText = [];
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  if (!node.parentElement.closest('script,style') && node.data.trim()) staticText.push([node, node.data]);
}
const attributeText = $$('body [aria-label], img[alt]').flatMap(el =>
  ['aria-label', 'alt'].filter(a => el.getAttribute(a)).map(a => [el, a, el.getAttribute(a)]));
const titleRu = document.title;
const metadata = $$('meta[name=description],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"]')
  .map(el => [el, el.content]);

/* Тема */
let theme = store.get('agmk-theme') === 'light' ? 'light' : 'dark';
function setTheme(next) {
  theme = next;
  root.dataset.theme = next;
  $('#themeBtn').setAttribute('aria-label', tr(next === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'));
  store.set('agmk-theme', next);
  // При открытии локальной копии язык и тема хранятся отдельно от сайта.
  $$('a[data-word]').forEach(link => {
    const target = new URL(link.href);
    target.searchParams.set('lang', language);
    target.searchParams.set('theme', next);
    link.href = target.href;
  });
}
$('#themeBtn').addEventListener('click', () => setTheme(theme === 'dark' ? 'light' : 'dark'));

/* Меню на телефоне и подсветка текущего раздела */
const nav = $('#nav'), menuBtn = $('#menuBtn');
function closeMenu() { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', () => menuBtn.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
nav.addEventListener('click', e => { if (e.target.tagName === 'A') closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

/* Появление при прокрутке */
if ('IntersectionObserver' in window) {
  root.classList.add('js');
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('in'); seen.unobserve(entry.target); }
  }), {rootMargin: '0px 0px -8% 0px'});
  $$('.rv').forEach(el => seen.observe(el));
  const links = $$('#nav a');
  const spy = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + entry.target.id));
  }), {rootMargin: '-45% 0px -50% 0px'});
  $$('main section[id]').forEach(section => spy.observe(section));
}

/* Демотест */
const QS=[
 {q:'Какой производственный фактор называют вредным?',o:['Фактор, воздействие которого на работника может привести к его заболеванию','Фактор, воздействие которого на работника может привести к его травме','Фактор, который снижает производительность труда, но не влияет на здоровье','Фактор, связанный с работой сверх нормальной продолжительности рабочего времени'],a:0,s:'ПКМ № 263, п. 3. Фактор, который может привести к травме, называют опасным.'},
 {q:'Кто проводит аттестацию рабочих мест по условиям труда?',o:['Работодатель совместно с аттестующей организацией по гражданско-правовому договору','Аттестующая организация самостоятельно по поручению органа государственной экспертизы','Государственная инспекция труда в ходе плановой проверки предприятия','Комиссия работодателя и профсоюза без привлечения сторонних организаций'],a:0,s:'ПКМ № 263, п. 10.'},
 {q:'Какова нормальная продолжительность рабочего времени по Трудовому кодексу Республики Узбекистан?',o:['Не более 40 часов в неделю','Не более 42 часов в неделю','Не более 45 часов в неделю','Не более 48 часов в неделю'],a:0,s:'Трудовой кодекс РУз. Для отдельных категорий работников установлена сокращённая продолжительность.'},
 {q:'Как подключают амперметр для измерения тока в цепи?',o:['Последовательно с нагрузкой','Параллельно нагрузке','Параллельно источнику питания','Между фазным проводом и корпусом'],a:0,s:'Через амперметр должен проходить весь ток нагрузки, поэтому его включают последовательно.'},
 {q:'Какой флюс добавляют в плавильную и конвертерную печи для образования железистого (фаялитового) шлака?',o:['Кварцевый флюс (SiO₂)','Известняк (CaCO₃)','Плавиковый шпат (CaF₂)','Кальцинированную соду (Na₂CO₃)'],a:0,s:'Фаялит — силикат железа (2FeO·SiO₂): для него нужен кремнезём.'}
];
let order = [], index = 0, answer = null, results = [];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function renderQuiz() {
  const done = index >= QS.length;
  $('#qBody').hidden = done;
  $('#qRes').hidden = !done;
  $('#qNum').textContent = Math.min(index + 1, QS.length) + ' / ' + QS.length;
  $$('#qSeg i').forEach((seg, i) => {
    seg.className = i < results.length ? (results[i] ? 'ok' : 'bad') : i === index ? 'now' : '';
  });
  if (done) {
    const score = results.filter(Boolean).length;
    $('#sc').textContent = score;
    $('#scT').textContent = tr(score >= 4 ? 'Отличный результат. Продолжите тренировку в боте.'
      : score >= 3 ? 'Хорошо. Закрепите результат в тренировке по разделам в боте.'
      : 'Есть что повторить: начните с тренировки по разделам в боте.');
    return;
  }
  const item = QS[index], locked = answer !== null;
  $('#qText').textContent = tr(item.q);
  $('#qOpts').replaceChildren(...order.map((k, i) => {
    const button = document.createElement('button'), letter = document.createElement('span');
    button.type = 'button';
    button.className = 'opt' + (locked && k === item.a ? ' ok' : locked && k === answer ? ' bad' : '');
    letter.textContent = locked && k === item.a ? '✓' : locked && k === answer ? '✗' : 'ABCD'[i];
    button.append(letter, tr(item.o[k]));
    button.disabled = locked;
    button.addEventListener('click', () => {
      answer = k;
      results.push(k === item.a);
      renderQuiz();
      $('#qNext').focus({preventScroll: true});
    });
    return button;
  }));
  $('#qSrc').hidden = $('#qNext').hidden = !locked;
  $('#qSrc').textContent = locked ? tr(answer === item.a ? '✓ Верно.' : '✗ Неверно.') + ' ' + tr(item.s) : '';
}
function nextQuestion() { answer = null; order = shuffle([0, 1, 2, 3]); renderQuiz(); }
function startQuiz() { index = 0; results = []; nextQuestion(); }
// Нажатая кнопка исчезает. Без переноса фокус уходит в начало страницы.
function focusQuiz() {
  const target = $('#qBody').hidden ? $('#qRes') : $('#qText');
  target.tabIndex = -1;
  target.focus({preventScroll: true});
}
$('#qNext').addEventListener('click', () => { index++; nextQuestion(); focusQuiz(); });
$('#qAgain').addEventListener('click', () => { startQuiz(); focusQuiz(); });

/* Экраны бота: повторяют оформление настоящих сообщений */
const bar = (done, total, width) => { const n = Math.floor(done * width / total); return '▰'.repeat(n) + '▱'.repeat(width - n); };
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function keys(cols, labels, main) {
  const box = el('div', 'keys');
  box.style.setProperty('--cols', cols);
  labels.forEach(label => box.append(el('span', label === main ? 'main' : '', tr(label))));
  return box;
}
const SCREENS = {
  train: () => {
    const b = el('div', 'bubble');
    b.append(tr('Вопрос 3 из 10 · Охрана труда') + '\n', el('span', 'meter', bar(3, 10, 10)), '\n\n',
      el('b', '', tr('Какова нормальная продолжительность рабочего времени?')), '\n',
      el('span', 'ok', '✓ A) ' + tr('Не более 40 часов в неделю')), '\n',
      el('span', 'bad', '✗ B)'), ' ' + tr('Не более 42 часов в неделю') + '\n',
      'C) ' + tr('Не более 45 часов в неделю') + '\nD) ' + tr('Не более 48 часов в неделю') + '\n\n',
      el('span', 'bad', tr('✗ Неверно.')),
      el('blockquote', '', tr('Источник: Трудовой кодекс РУз')));
    return [b, keys(2, ['Дальше', 'Закончить'], 'Дальше')];
  },
  mist: () => {
    const b = el('div', 'bubble');
    b.textContent = tr('Вопросов в работе над ошибками: 6.\nВопрос уходит из списка после двух верных ответов подряд.');
    return [b, keys(2, ['Начать', 'В меню'], 'Начать')];
  },
  exam: () => {
    const b = el('div', 'bubble');
    b.append(tr('Результат: 75 % (15 из 20). Сдано.') + '\n', el('span', 'meter', bar(15, 20, 10)), '\n\n' + tr('По разделам:') + '\n');
    [['Охрана труда', 3, 3], ['Стандарты ISO', 2, 3], ['Электротехника', 1, 2], ['Физика', 2, 2]].forEach(([name, ok, n]) =>
      b.append('\n' + tr(name) + '\n', el('span', 'meter', bar(ok, n, 8)), '  ' + ok + ' / ' + n + '\n'));
    return [b, keys(1, ['Разобрать ошибки', 'В меню'])];
  },
  prog: () => {
    const b = el('div', 'bubble');
    b.append(el('b', '', tr('Прогресс по разделам')), el('span', 'meter', bar(64, 210, 10)), '  64 / 210 · 30 %\n');
    [['Труд, оплата и нормирование', 18, 56], ['Охрана труда', 21, 27], ['Физика', 9, 20], ['Электротехника', 5, 20]].forEach(([name, ok, n]) =>
      b.append('\n' + tr(name) + '\n', el('span', 'meter', bar(ok, n, 8)), '  ' + ok + ' / ' + n + '\n'));
    return [b, keys(2, ['Быстрая серия', 'Тренировка', 'Экзамен', 'Мои ошибки'], 'Быстрая серия')];
  }
};
let screen = 'train';
function renderScreen() { $('#screen').replaceChildren(...SCREENS[screen]()); }
const tabs = $$('#route button');
function selectTab(tab) {
  screen = tab.dataset.screen;
  tabs.forEach(t => { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; });
  renderScreen();
}
tabs.forEach((tab, i) => {
  tab.tabIndex = i ? -1 : 0;
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', e => {
    const step = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});

/* Калькулятор (учебный пример) */
let fmt = new Intl.NumberFormat(language);
const num = id => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : 0; };
function calc() {
  const salary = Math.max(0, num('#sal')), base = num('#base') / 100;
  const k = ['#k1', '#k2', '#k3'].map(id => num(id) / 100);
  ['base', 'k1', 'k2', 'k3'].forEach(id => { $('#' + id + 'V').textContent = $('#' + id).value + '%'; });
  const idx = (k[0] + k[1] + k[2]) / 3, bonus = salary * base * idx, total = salary + bonus;
  $('#rK').textContent = Math.round(idx * 100) + '%';
  $('#rD').textContent = (idx >= 1 ? '+' : '') + Math.round((idx - 1) * 100) + '%';
  $('#rS').textContent = fmt.format(Math.round(salary));
  $('#rB').textContent = fmt.format(Math.round(bonus));
  $('#rT').textContent = fmt.format(Math.round(total));
  // Numbers remain synchronous. Only the chart interpolates between inputs.
  $('#dialReadout').textContent = $('#rK').textContent;
  $('#kpiArc').style.strokeDashoffset = String(Math.max(0, 120 - idx * 100));
  $('#barSal').style.transform = 'scaleX(' + (total ? salary / total : 0) + ')';
  $('#barBonus').style.transform = 'scaleX(' + (total ? bonus / total : 0) + ')';
  for (const input of $$('.calc input[type=range]')) {
    input.style.setProperty('--level', (100 * input.valueAsNumber / Number(input.max)) + '%');
  }
  const n = $('#rT').textContent.replace(/\D/g, '').length;
  $('#rT').parentElement.dataset.length = n > 11 ? 'long' : n > 9 ? 'medium' : 'usual';
}
['#sal', '#base', '#k1', '#k2', '#k3'].forEach(id => $(id).addEventListener('input', calc));

function setLanguage(next) {
  language = next;
  root.lang = next;
  store.set('agmk-lang', next);
  staticText.forEach(([node, ru]) => { node.data = ru.replace(ru.trim(), tr(ru.trim())); });
  attributeText.forEach(([node, attr, ru]) => node.setAttribute(attr, tr(ru)));
  metadata.forEach(([node, ru]) => { node.content = tr(ru); });
  document.title = tr(titleRu);
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === language)));
  setTheme(theme);
  fmt = new Intl.NumberFormat(language);
  Site.renderDetails();
  document.dispatchEvent(new Event('site:language'));
  calc();
  renderScreen();
  renderQuiz();
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.lang)));
order = shuffle([0, 1, 2, 3]);
setLanguage(language);
})();
