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
        item.textContent = this.planLabel(plan) + ' · ' + this.price(plan);
        return item;
      }));
    });
    document.querySelectorAll('[data-preview-only]').forEach(node => {
      node.hidden = Boolean(SITE_CONFIG.PAY_API_BASE.trim());
    });
  }
};
