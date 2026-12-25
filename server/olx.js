const ALLOWED_HOSTS = new Set(['olx.ua', 'www.olx.ua']);
const MAX_BYTES = 2 * 1024 * 1024;

export function checkOlxUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { throw new Error('Вкажіть коректне посилання'); }
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname)) {
    throw new Error('Підтримуються лише посилання виду https://www.olx.ua/…');
  }
  return u;
}

async function fetchPage(url) {
  let current = url;
  for (let i = 0; i < 4; i += 1) {
    const res = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RentalIS-import/1.0)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'uk-UA,uk;q=0.9',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = checkOlxUrl(new URL(res.headers.get('location'), current).href);
      continue;
    }
    if (!res.ok) throw new Error(`OLX не віддав сторінку (код ${res.status}). Заповніть поля вручну`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error('Сторінка занадто велика');
    return buf.toString('utf-8');
  }
  throw new Error('Забагато перенаправлень');
}

const decode = (s) => String(s)
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (html) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const num = (s) => Number(String(s).replace(',', '.'));

function metaContent(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1] || '') : '';
}

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      (Array.isArray(data) ? data : [data]).forEach((d) => out.push(d));
    } catch {  }
  }
  return out;
}

export function parseOlx(html) {
  const found = {};
  let price = null;

  for (const d of jsonLd(html)) {
    if (d.description && !found.description) found.description = strip(String(d.description));
    const offer = Array.isArray(d.offers) ? d.offers[0] : d.offers;
    if (offer?.price && price == null) { price = num(offer.price); found.currency = offer.priceCurrency; }
    const addr = d.address || d.areaServed;
    if (typeof addr === 'string' && !found.address) found.address = addr;
    if (addr?.streetAddress && !found.address) {
      found.address = [addr.streetAddress, addr.addressLocality].filter(Boolean).join(', ');
    }
  }

  if (!found.description) {
    const d = metaContent(html, 'og:description') || metaContent(html, 'description');
    if (d) found.description = d;
  }

  const text = strip(html);
  const area = text.match(/Загальна площа:?\s*([\d.,]+)\s*м/i);
  if (area) found.area = num(area[1]);
  const floor = text.match(/(?:^|\s)Поверх:?\s*(\d+)/i);
  if (floor) found.floor = Number(floor[1]);
  const rooms = text.match(/Кількість кімнат:?\s*(\d+)/i) || (metaContent(html, 'og:title') + ' ' + text.slice(0, 400)).match(/(\d+)[\s-]*(?:кімнатн|к\.?\s*кв|кімн)/i);
  if (rooms) found.rooms = Number(rooms[1]);

  if (price == null) {
    const p = text.match(/(\d{1,3}(?:\s\d{3})+|\d{3,7})\s*грн/i);
    if (p) price = num(p[1].replace(/\s/g, ''));
  }
  const title = metaContent(html, 'og:title');
  const head = `${title} ${found.description || ''}`.toLowerCase();
  if (/комерц|офіс|приміщенн|магазин|склад|торгов/.test(title.toLowerCase())) found.property_type = 'commercial';
  else if (/будинок|будинку|дім\b|котедж|дача/.test(title.toLowerCase())) found.property_type = 'house';
  else if (/квартир|кімнатн/.test(head)) found.property_type = 'apartment';
  const pricePeriod = /за добу|на добу|подобов|посуточ/.test(`${head} ${text.toLowerCase()}`) ? 'day' : 'month';
  const currency = found.currency || 'UAH';
  delete found.currency;
  return { found, price, currency, pricePeriod: /прода/i.test(title) ? 'sale' : pricePeriod, title };
}

export async function importFromOlx(rawUrl) {
  const url = checkOlxUrl(rawUrl);
  const html = await fetchPage(url);
  const { found, price, currency, pricePeriod, title } = parseOlx(html);
  if (!Object.keys(found).length && price == null) {
    throw new Error('Не вдалося розпізнати оголошення (OLX міг заблокувати запит). Заповніть поля вручну');
  }
  return { fields: found, olx_price: price, currency, price_period: pricePeriod, title };
}
