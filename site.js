'use strict';

const Site = {
  lang() { return document.documentElement.lang === 'uz' ? 'uz' : 'ru'; },
  planLabel(plan) {
    if (this.lang() === 'uz') return plan.months + ' oy';
    const plural = new Intl.PluralRules('ru').select(plan.months);
    return plan.months + ' ' + ({ one: 'месяц', few: 'месяца', many: 'месяцев', other: 'месяца' })[plural];
  },
  price(plan) { return new Intl.NumberFormat(this.lang()).format(plan.amount) + ' UZS'; },
  botUrl(payload) {
    const url = new URL('https://t.me/' + SITE_CONFIG.BOT_USERNAME);
    if (payload) url.searchParams.set('start', payload);
    return url.href;
  },
  renderDetails() {
    document.querySelectorAll('[data-seller]').forEach(node => {
      const field = SITE_CONFIG.SELLER[node.dataset.seller];
      node.textContent = typeof field === 'string' ? field : field[this.lang()];
    });
    document.querySelectorAll('[data-bot]').forEach(link => { link.href = this.botUrl(); });
    document.querySelectorAll('[data-plan-list]').forEach(list => {
      list.replaceChildren(...Object.values(SITE_CONFIG.PLANS).map(plan => {
        const item = document.createElement('li');
        const price = document.createElement('strong');
        price.textContent = this.price(plan);
        item.append(this.planLabel(plan) + (list.classList.contains('plan-list') ? '' : ' · '), price);
        return item;
      }));
    });
    document.querySelectorAll('[data-preview-only]').forEach(node => {
      node.hidden = Boolean(SITE_CONFIG.PAY_API_BASE.trim());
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
