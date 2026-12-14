'use strict';

const SITE_CONFIG = {
  PAY_API_BASE: '', // Пусто для превью. Для рабочего сайта укажите '/api/pay'.
  BOT_USERNAME: 'kpi_agmk_bot',
  // Согласовано 14.12.2026. Срок указан в днях, сумма за весь срок в UZS.
  PLANS: {
    '1m': { days: 30, amount: 49000 },
    '3m': { days: 90, amount: 129000 },
    '6m': { days: 180, amount: 229000 }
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
