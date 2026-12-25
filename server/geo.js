const MAP = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ю: 'iu', я: 'ia' };
const FIRST = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };

const ALIASES = {
  kiev: 'Київ', lvov: 'Львів', odessa: 'Одеса', kharkov: 'Харків', dnepr: 'Дніпро', dnepropetrovsk: 'Дніпро', dnipropetrovsk: 'Дніпро',
  zaporozhye: 'Запоріжжя', zaporizhzhya: 'Запоріжжя', nikolaev: 'Миколаїв', vinnitsa: 'Вінниця', chernigov: 'Чернігів',
  chernovtsy: 'Чернівці', rovno: 'Рівне', ternopol: 'Тернопіль', zhitomir: 'Житомир', cherkassy: 'Черкаси', uzhgorod: 'Ужгород',
  kremenchug: 'Кременчук', krivoyrog: 'Кривий Ріг',
};

const clean = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const latin = (name) => name.toLowerCase().replace(/зг/g, 'zgh').split(/([ -])/)
  .map((word) => [...word].map((ch, i) => (i === 0 && FIRST[ch]) || MAP[ch] || '').join(''))
  .join('');

export function matchCity(english, cities) {
  const key = clean(String(english || ''));
  if (!key) return null;
  if (cities.includes(ALIASES[key])) return ALIASES[key];
  return cities.find((c) => clean(latin(c)) === key) || null;
}

const PRIVATE = /^(::1$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|f[cd])/;
const cache = new Map();

export async function cityByIp(rawIp, cities) {
  let ip = String(rawIp || '').replace(/^::ffff:/, '');
  if (PRIVATE.test(ip)) ip = '';
  const saved = cache.get(ip);
  if (saved && Date.now() - saved.at < 3600_000) return matchCity(saved.city, cities);
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(2500) });
    const data = await res.json();
    if (!data.success) return null;
    if (cache.size > 1000) cache.clear();
    const city = data.country_code === 'UA' ? data.city : '';
    cache.set(ip, { city, at: Date.now() });
    return matchCity(city, cities);
  } catch {
    return null;
  }
}
