'use strict';

const Site = {
  lang() { return document.documentElement.lang === 'uz' ? 'uz' : 'ru'; },
  planLabel(plan) {
    return plan.days + (this.lang() === 'uz' ? ' kun' : ' дней');
  },
  price(plan) { return new Intl.NumberFormat(this.lang()).format(plan.amount) + ' UZS'; },
  botUrl(payload) {
    const url = new URL('https://t.me/' + SITE_CONFIG.BOT_USERNAME);
    if (payload) url.searchParams.set('start', payload);
    return url.href;
  },
  renderDetails() {
    const seller = document.querySelector('.seller-line');
    if (seller) seller.hidden = !SITE_CONFIG.PAY_API_BASE;
    document.querySelectorAll('[data-seller]').forEach(node => {
      const field = SITE_CONFIG.SELLER[node.dataset.seller];
      const value = typeof field === 'string' ? field : field[this.lang()];
      node.textContent = value.startsWith('[') ? (this.lang() === 'uz' ? 'Kelishilmoqda' : 'На согласовании') : value;
    });
    document.querySelectorAll('[data-bot]').forEach(link => { link.href = this.botUrl('lang_' + this.lang()); });
    document.querySelectorAll('[data-plan-list]').forEach(list => {
      list.replaceChildren(...Object.entries(SITE_CONFIG.PLANS).map(([id, plan]) => {
        const item = document.createElement('li');
        const price = document.createElement('strong');
        price.textContent = this.price(plan);
        const cards = list.closest('#plans');
        if (cards) {
          const term = document.createElement('div');
          term.className = 'term';
          term.textContent = this.planLabel(plan);
          item.append(term, price);
        } else item.append(this.planLabel(plan) + ' · ', price);
        if (cards) {
          const base = SITE_CONFIG.PLANS['1m'];
          const saving = base.amount * plan.days / base.days - plan.amount;
          const summary = document.createElement('span');
          const uz = this.lang() === 'uz';
          summary.textContent = saving > 0
            ? (uz ? 'Tejam ' : 'Экономия ') + this.price({amount: saving}).replace(/\s/g, '\u00a0')
            : (uz ? 'Qisqa muddatli tayyorgarlik uchun' : 'Для короткой подготовки');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'tg';
          button.dataset.openSubscription = id;
          button.textContent = (uz ? 'Tanlash · ' : 'Выбрать · ') + this.planLabel(plan);
          item.append(summary, button);
        }
        return item;
      }));
    });
    document.querySelectorAll('[data-preview-only]').forEach(node => {
      node.hidden = Boolean(SITE_CONFIG.PAY_API_BASE.trim());
    });
    document.querySelectorAll('[data-live-only]').forEach(node => {
      node.hidden = !SITE_CONFIG.PAY_API_BASE.trim();
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const options = document.querySelector('.sample-options');
  if (!options) return;
  const results = document.querySelectorAll('.sample-result span');
  options.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      options.classList.add('answered');
      for (const choice of options.children) choice.setAttribute('aria-pressed', String(choice === button));
      const answer = button.hasAttribute('data-correct') ? 1 : 2;
      results.forEach((line, i) => { line.hidden = i !== answer; });
    });
  });
});
