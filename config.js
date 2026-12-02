'use strict';

const SITE_CONFIG = {
  PAY_API_BASE: '', // Пусто для превью. Для рабочего сайта укажите '/api/pay'.
  BOT_USERNAME: 'kpi_agmk_bot',
  // Ориентировочные цены. Перед запуском утвердите и синхронизируйте с API.
  PLANS: {
    '1m': { months: 1, amount: 49000 },
    '3m': { months: 3, amount: 129000 },
    '6m': { months: 6, amount: 229000 }
  },
  SELLER: {
    name: { ru: '[УКАЗАТЬ ФИО / НАЗВАНИЕ]', uz: '[F.I.SH. / NOMINI KIRITING]' },
    status: { ru: '[УКАЗАТЬ СТАТУС]', uz: '[MAQOMINI KIRITING]' },
    taxId: { ru: '[УКАЗАТЬ ИНН]', uz: '[STIRNI KIRITING]' },
    address: { ru: '[УКАЗАТЬ АДРЕС]', uz: '[MANZILNI KIRITING]' },
    email: { ru: '[УКАЗАТЬ EMAIL]', uz: '[EMAILNI KIRITING]' },
    phone: { ru: '[УКАЗАТЬ ТЕЛЕФОН]', uz: '[TELEFONNI KIRITING]' },
    telegram: { ru: '[УКАЗАТЬ TELEGRAM ПОДДЕРЖКИ]', uz: '[YORDAM TELEGRAMINI KIRITING]' }
  }
};
