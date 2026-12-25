import { money } from './api.js';

export const TYPES = [
  ['apartment', 'Квартири'],
  ['house', 'Будинки'],
  ['commercial', 'Комерція'],
];

export const TYPE_LABEL = { apartment: 'Квартира', house: 'Будинок', commercial: 'Комерція' };
export const TYPE_GENITIVE = { '': 'нерухомості', apartment: 'квартир', house: 'будинків', commercial: 'комерційної нерухомості' };

const WORDS = {
  apartment: ['кімната', 'кімнати', 'кімнат'],
  house: ['кімната', 'кімнати', 'кімнат'],
  commercial: ['приміщення', 'приміщення', 'приміщень'],
};
const ITEMS = {
  apartment: ['квартира', 'квартири', 'квартир'],
  house: ['будинок', 'будинки', 'будинків'],
  commercial: ['об’єкт', 'об’єкти', 'об’єктів'],
  '': ['об’єкт', 'об’єкти', 'об’єктів'],
};

function pick(forms, n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}

export const roomWord = (type, n) => pick(WORDS[type] || WORDS.apartment, n);
export const itemWord = (type, n) => pick(ITEMS[type] || ITEMS[''], n);
export const floorLabel = (type) => (type === 'house' ? 'Поверхів' : 'Поверх');
export const roomsLabel = (type) => (type === 'commercial' ? 'Приміщень' : 'Кімнат');

export function priceLines(apt, period) {
  if (period === 'sale' && apt.price_sale != null) {
    const usd = (n) => `${Math.round(n).toLocaleString('uk-UA')} $`;
    return { main: { text: usd(apt.price_sale), unit: '' }, alt: { text: usd(apt.price_sale / apt.area), unit: 'за м²' } };
  }
  const month = apt.price_per_month != null ? { text: `${money(apt.price_per_month)} грн`, unit: 'за місяць' } : null;
  return { main: month, alt: null };
}
