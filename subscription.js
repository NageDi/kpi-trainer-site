'use strict';

(() => {
  const form = document.querySelector('#subscription-form');
  const dialog = document.querySelector('#subscription-dialog');
  const planSelect = form.elements.plan;
  const submit = form.querySelector('[type=submit]');
  const links = document.querySelector('#payment-links');
  const clickLink = document.querySelector('#click-link');
  const botLink = document.querySelector('#payment-bot-link');
  const params = new URLSearchParams(location.search);
  const rawToken = params.get('order_token');
  const returnId = params.get('return_order');
  const storageKey = 'pn-click-order';
  const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(value);
  const apiBase = SITE_CONFIG.PAY_API_BASE.trim().replace(/\/+$/, '');
  const messages = {
    changed: ['Цена тарифа изменилась. Обновите страницу и проверьте сумму.', 'Tarif narxi oʻzgardi. Sahifani yangilang va summani tekshiring.'],
    returned: ['Откройте бота, чтобы проверить оплату и активировать подписку.', 'Toʻlovni tekshirish va obunani faollashtirish uchun botni oching.'],
    missing: ['Ссылка на заказ недоступна в этой вкладке. Вернитесь в исходную вкладку или обратитесь в поддержку перед повторной оплатой.', 'Bu oynada buyurtma havolasi mavjud emas. Qayta toʻlashdan oldin dastlabki oynaga qayting yoki yordam xizmatiga murojaat qiling.'],
    preview: ['Предпросмотр: приём платежей ещё не подключён. Заказ и списание не выполняются.', 'Koʻrib chiqish rejimi: toʻlovlar hali ulanmagan. Buyurtma rasmiylashtirilmaydi va pul yechilmaydi.'],
    bot: ['Оформление по ссылке из Telegram-бота.', 'Buyurtma Telegram-bot havolasi orqali rasmiylashtiriladi.'],
    invalid: ['Ссылка из бота содержит недействительный код заказа. Откройте новую ссылку в боте.', 'Bot havolasidagi buyurtma kodi yaroqsiz. Botda yangi havolani oching.'],
    pending: ['Создаём заказ…', 'Buyurtma rasmiylashtirilmoqda…'],
    ready: ['Заказ создан. Оплатите его в Click, затем откройте бота по ссылке ниже.', 'Buyurtma yaratildi. Click orqali toʻlang, soʻng quyidagi havola orqali botni oching.'],
    error: ['Платёжный сервис сейчас недоступен. Повторите попытку позже.', 'Toʻlov xizmati hozir ishlamayapti. Keyinroq qayta urinib koʻring.']
  };
  const initialStatus = rawToken !== null && !validToken(rawToken) ? 'invalid'
    : !apiBase ? 'preview' : rawToken ? 'bot' : '';
  let status = initialStatus;

  function renderStatus() {
    document.querySelector('#payment-status').textContent = messages[status]?.[Site.lang() === 'uz' ? 1 : 0] || '';
    links.hidden = !['ready', 'returned'].includes(status);
    const returning = status === 'returned' || status === 'missing';
    clickLink.hidden = returning;
    form.querySelectorAll('label, select, button').forEach(node => { node.hidden = returning; });
    // Сохраняем показанный заказ и ссылки, пока пользователь не изменит тариф.
    submit.disabled = ['pending', 'ready', 'invalid', 'returned', 'missing', 'changed'].includes(status);
    planSelect.disabled = status === 'pending';
  }

  function renderPlans() {
    const selected = planSelect.value;
    planSelect.replaceChildren(...Object.entries(SITE_CONFIG.PLANS).map(([id, plan]) =>
      new Option(Site.planLabel(plan) + ' · ' + Site.price(plan), id)
    ));
    if (Object.hasOwn(SITE_CONFIG.PLANS, selected)) planSelect.value = selected;
    renderStatus();
  }

  function setStatus(next) {
    status = next;
    renderStatus();
  }

  document.addEventListener('site:language', renderPlans);
  document.querySelectorAll('[data-open-subscription]').forEach(button => {
    button.addEventListener('click', () => dialog.showModal());
  });
  document.querySelector('#close-subscription').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (status === 'returned' || status === 'missing') setStatus(initialStatus);
  });
  planSelect.addEventListener('change', () => setStatus(initialStatus));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity() || submit.disabled || !apiBase) return;

    const payload = {
      plan_id: planSelect.value,
      expected_amount_uzs: SITE_CONFIG.PLANS[planSelect.value].amount,
      language: Site.lang(),
      accept_offer: form.elements.offer.checked,
      accept_privacy: form.elements.privacy.checked
    };
    if (rawToken) payload.order_token = rawToken;

    setStatus('pending');
    try {
      const response = await fetch(apiBase + '/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(15000)
      });
      if (response.status === 403 && rawToken) return setStatus('invalid');
      if (response.status === 409) return setStatus('changed');
      if (!response.ok) throw new Error('Order request failed');
      const { payment_url, order_token, order_id, amount_uzs } = await response.json();
      const paymentUrl = new URL(payment_url);
      if (amount_uzs !== payload.expected_amount_uzs ||
          paymentUrl.searchParams.get('amount') !== String(amount_uzs)) return setStatus('changed');
      if (!Number.isSafeInteger(order_id) || order_id <= 0 ||
          paymentUrl.searchParams.get('transaction_param') !== String(order_id)) throw new Error('Invalid order');
      if (!validToken(order_token) || paymentUrl.protocol !== 'https:' || paymentUrl.username ||
          paymentUrl.password || paymentUrl.port ||
          !['my.click.uz', 'click.uz'].includes(paymentUrl.hostname)) {
        throw new Error('Invalid order response');
      }
      clickLink.href = paymentUrl.href;
      botLink.href = Site.botUrl('pay_' + order_token);
      // При запрете sessionStorage оставляем исходную вкладку со ссылкой активации.
      clickLink.target = '_blank';
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({
          id: String(order_id), token: order_token, plan: payload.plan_id
        }));
        clickLink.target = '_self';
      } catch {}
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  });

  renderPlans();
  if (rawToken !== null) dialog.showModal();
  else if (returnId !== null && apiBase) {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
    if (saved?.id === returnId && validToken(saved.token) && Object.hasOwn(SITE_CONFIG.PLANS, saved.plan)) {
      planSelect.value = saved.plan;
      botLink.href = Site.botUrl('pay_' + saved.token);
      setStatus('returned');
    } else {
      setStatus('missing');
    }
    dialog.showModal();
  }
})();
