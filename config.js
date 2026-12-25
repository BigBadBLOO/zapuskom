window.STUDIO = {
  contacts: {
    telegram: '',
    phone: '',
    email: '',
  },
  legal: '',
  sites: [
    { id: 'landing', name: 'Лендинг', note: 'Одна страница, до 8 блоков', price: 45000 },
    { id: 'company', name: 'Сайт компании', note: '5–10 страниц, связь с CRM', price: 100000, from: true, includes: ['crm'] },
    { id: 'shop', name: 'Интернет-магазин', note: 'Каталог, корзина, оплата', price: 150000, from: true, includes: ['crm'] },
  ],
  extras: [
    { id: 'texts', name: 'Написать тексты', price: 10000 },
    { id: 'crm', name: 'Связать с CRM', price: 15000 },
    { id: 'booking', name: 'Онлайн-запись', price: 15000 },
    { id: 'support', name: 'Поддержка', price: 5000, monthly: true },
  ],
};
