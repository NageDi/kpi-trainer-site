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
  const storageKey = id => 'pn-click-order-' + id;
  const attempts = new Map();
  function attemptFor(plan) {
    const key = 'pn-attempt-' + plan;
    let attempt = attempts.get(plan);
    try { attempt ||= sessionStorage.getItem(key); } catch {}
    if (!attempt) {
      attempt = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
      attempts.set(plan, attempt);
      try { sessionStorage.setItem(key, attempt); } catch {}
    }
    return attempt;
  }

  function completeAttempt(plan) {
    attempts.delete(plan);
    try { sessionStorage.removeItem('pn-attempt-' + plan); } catch {}
  }

  const ticket = document.querySelector('#ticket');
  const check = document.querySelector('#check-order');
  let current;
  async function checkOrder() {
    const target = current;
    check.disabled = true;
    try {
      const response = await fetch(apiBase + '/status', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({order_token:target.token}), signal:AbortSignal.timeout(10000), redirect:'error'
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (current !== target || !['ready','returned','waiting'].includes(status)) return;
      if (String(data.order_id) !== String(target.id)) throw new Error();
      if (data.status === 'paid') setStatus('paid');
      else if (data.status === 'cancelled') setStatus('cancelled');
      else if (status === 'ready') {
        document.querySelector('#payment-status').textContent = messages.waiting[Site.lang() === 'uz' ? 1 : 0];
      } else setStatus('waiting');
    } catch {
      if (current === target && !links.hidden) document.querySelector('#payment-status').textContent =
        messages.error[Site.lang() === 'uz' ? 1 : 0];
    } finally { check.disabled = false; }
  }
  check.addEventListener('click', checkOrder);
  function activation(id, token) {
    current = {id, token};
    botLink.href = Site.botUrl('pay_' + token);
    const label = (Site.lang() === 'uz' ? 'Buyurtma' : 'Заказ') + ' № ' + id;
    document.querySelector('#order-number').textContent = label;
    ticket.download = 'ProfNavigator-' + id + '.txt';
    if (ticket.href.startsWith('blob:')) URL.revokeObjectURL(ticket.href);
    ticket.href = URL.createObjectURL(new Blob([label, '\n', botLink.href, '\n'], {type:'text/plain;charset=utf-8'}));
  }
  const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(value);
  const apiBase = SITE_CONFIG.PAY_API_BASE.trim().replace(/\/+$/, '');
  const messages = {
    closed: ['Заказ завершён. Проверьте доступ в боте по сохранённой ссылке.', 'Buyurtma yakunlangan. Saqlangan havola orqali botda obunani tekshiring.'],
    paid: ['Оплата подтверждена. Откройте бота и нажмите «Начать».', 'Toʻlov tasdiqlandi. Botni oching va «Boshlash» tugmasini bosing.'],
    waiting: ['Ожидаем подтверждение Click. Если вы уже оплатили, повторите проверку через минуту.', 'Click tasdigʻini kutyapmiz. Toʻlagan boʻlsangiz, bir daqiqadan soʻng yana tekshiring.'],
    cancelled: ['Платёж отменён. Доступ по этому заказу не выдан.', 'Toʻlov bekor qilindi. Bu buyurtma boʻyicha obuna faollashmadi.'],
    changed: ['Цена тарифа изменилась. Обновите страницу и проверьте сумму.', 'Tarif narxi oʻzgardi. Sahifani yangilang va summani tekshiring.'],
    returned: ['Откройте бота, чтобы проверить оплату и активировать подписку.', 'Toʻlovni tekshirish va obunani faollashtirish uchun botni oching.'],
    missing: ['Ссылка на заказ недоступна в этой вкладке. Откройте ссылку из сохранённого файла ProfNavigator или вернитесь в исходную вкладку.', 'Bu oynada buyurtma havolasi mavjud emas. Saqlangan ProfNavigator faylidagi havolani oching yoki dastlabki oynaga qayting.'],
    preview: ['Предпросмотр: приём платежей ещё не подключён. Заказ и списание не выполняются.', 'Koʻrib chiqish rejimi: toʻlovlar hali ulanmagan. Buyurtma rasmiylashtirilmaydi va pul yechilmaydi.'],
    bot: ['Оформление по ссылке из Telegram-бота.', 'Buyurtma Telegram-bot havolasi orqali rasmiylashtiriladi.'],
    invalid: ['Ссылка из бота содержит недействительный код заказа. Откройте новую ссылку в боте.', 'Bot havolasidagi buyurtma kodi yaroqsiz. Botda yangi havolani oching.'],
    pending: ['Создаём заказ…', 'Buyurtma rasmiylashtirilmoqda…'],
    ready: ['Заказ создан. Сохраните личную ссылку, оплатите в Click и проверьте оплату.', 'Buyurtma yaratildi. Shaxsiy havolani saqlang, Click orqali toʻlang va toʻlovni tekshiring.'],
    error: ['Платёжный сервис сейчас недоступен. Повторите попытку позже.', 'Toʻlov xizmati hozir ishlamayapti. Keyinroq qayta urinib koʻring.']
  };
  const initialStatus = rawToken !== null && !validToken(rawToken) ? 'invalid'
    : !apiBase ? 'preview' : rawToken ? 'bot' : '';
  let status = initialStatus;

  function renderStatus() {
    document.querySelector('#payment-status').textContent = messages[status]?.[Site.lang() === 'uz' ? 1 : 0] || '';
    links.hidden = !['ready', 'returned', 'paid', 'waiting'].includes(status);
    const returning = ['paid','returned','waiting','missing','cancelled'].includes(status);
    clickLink.hidden = returning;
    form.querySelectorAll('label, select, button').forEach(node => { node.hidden = returning; });
    check.hidden = !['ready','waiting','returned'].includes(status);
    botLink.hidden = status !== 'paid';
    ticket.nextElementSibling.hidden = status === 'paid';
    // Сохраняем показанный заказ и ссылки, пока пользователь не изменит тариф.
    form.querySelectorAll('.consent').forEach(node => { node.hidden = returning || !apiBase || status === 'ready'; });
    submit.hidden = returning || !apiBase || status === 'ready';
    submit.disabled = returning || !apiBase || ['pending', 'ready', 'invalid', 'returned', 'missing', 'changed'].includes(status);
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
  document.querySelector('#plans').addEventListener('click', event => {
    const button = event.target.closest('[data-open-subscription]');
    if (!button) return;
    const plan = button.dataset.openSubscription;
    if (status !== 'pending' && planSelect.value !== plan) {
      planSelect.value = plan;
      planSelect.dispatchEvent(new Event('change'));
    }
    dialog.showModal();
  });
  document.querySelector('#close-subscription').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (['paid','returned','waiting','missing','cancelled'].includes(status)) setStatus(initialStatus);
  });
  planSelect.addEventListener('change', () => {
    form.elements.offer.checked = form.elements.privacy.checked = false;
    setStatus(initialStatus);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity() || submit.disabled || !apiBase) return;

    const payload = {
      plan_id: planSelect.value,
      expected_days: SITE_CONFIG.PLANS[planSelect.value].days,
      attempt_id: attemptFor(planSelect.value),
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
      if (response.status === 410) { completeAttempt(payload.plan_id); return setStatus('closed'); }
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
      activation(order_id, order_token);
      completeAttempt(payload.plan_id);
      // При запрете sessionStorage оставляем исходную вкладку со ссылкой активации.
      clickLink.target = '_blank';
      try {
        sessionStorage.setItem(storageKey(order_id), JSON.stringify({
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
    try { saved = JSON.parse(sessionStorage.getItem(storageKey(returnId))); } catch {}
    if (saved?.id === returnId && validToken(saved.token) && Object.hasOwn(SITE_CONFIG.PLANS, saved.plan)) {
      planSelect.value = saved.plan;
      activation(returnId, saved.token);
      setStatus('returned');
      checkOrder();
    } else {
      setStatus('missing');
    }
    dialog.showModal();
  }
})();
