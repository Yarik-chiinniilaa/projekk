import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ApartmentCard from './ApartmentCard.jsx';
import { TYPES, TYPE_GENITIVE, itemWord } from '../propertyTypes.js';

const ROOMS = [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4+']];

let geoRequest;
const detectCity = () => {
  geoRequest ||= api.geo().then((r) => r.city || 'Київ').catch(() => 'Київ');
  return geoRequest;
};

function Dropdown({ label, active, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current.contains(e.target))) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="dd" ref={ref}>
      <button type="button" className={`dd-btn${active ? ' on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && (
        <div className="dd-panel">
          {children}
          <button type="button" className="btn primary" onClick={() => setOpen(false)}>Готово</button>
        </div>
      )}
    </div>
  );
}

const rangeText = (from, to, unit) => [from && `від ${from}`, to && `до ${to}`].filter(Boolean).join(' ') + ` ${unit}`;

export default function Catalog({ deal }) {
  const [params, setParams] = useSearchParams();
  const [cities, setCities] = useState([]);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const sale = deal === 'sale';
  const get = (k) => params.get(k) || '';
  const period = sale ? 'sale' : 'month';
  const type = get('type') || 'apartment';
  const [home, setHome] = useState(null);
  const city = get('city') || home || 'Київ';
  const rooms = get('rooms').split(',').filter(Boolean);
  const unit = sale ? '$' : 'грн/міс';

  const update = (changes) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    api.cities().then(setCities).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    detectCity().then(setHome);
  }, []);

  const query = params.toString();
  useEffect(() => {
    if (!home && !get('city')) return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      api.catalog({ ...Object.fromEntries(params), city, type, deal })
        .then((rows) => { if (!cancelled) { setItems(rows); setError(''); } })
        .catch((e) => { if (!cancelled) { setItems([]); setError(e.message); } });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, deal, home]);

  const toggleRoom = (v) => update({ rooms: (rooms.includes(v) ? rooms.filter((r) => r !== v) : [...rooms, v]).sort().join(',') });

  const range = (name, hint) => (
    <div className="dd-row">
      {[['min', 'Від'], ['max', 'До']].map(([side, text]) => (
        <input key={side} type="number" min="0" placeholder={text} aria-label={`${hint}: ${text.toLowerCase()}`}
          value={get(`${side}_${name}`)} onChange={(e) => update({ [`${side}_${name}`]: e.target.value })} />
      ))}
    </div>
  );

  const typeName = TYPES.find(([v]) => v === type)?.[1] || 'Квартири';
  const has = (name) => get(`min_${name}`) || get(`max_${name}`);

  const applied = [
    type !== 'apartment' && [typeName, { type: '' }],
    rooms.length && [`Кімнат: ${rooms.map((r) => (r === '4' ? '4+' : r)).join(', ')}`, { rooms: '' }],
    has('price') && [rangeText(get('min_price'), get('max_price'), unit), { min_price: '', max_price: '' }],
    has('area') && [rangeText(get('min_area'), get('max_area'), 'м²'), { min_area: '', max_area: '' }],
    has('floor') && [rangeText(get('min_floor'), get('max_floor'), 'поверх'), { min_floor: '', max_floor: '' }],
    get('not_first') && ['Не перший поверх', { not_first: '' }],
    get('with_photo') && ['Тільки з фото', { with_photo: '' }],
  ].filter(Boolean);

  const check = (name, text) => (
    <label className="check">
      <input type="checkbox" checked={Boolean(get(name))} onChange={(e) => update({ [name]: e.target.checked ? '1' : '' })} />
      {text}
    </label>
  );

  return (
    <>
      <div className="topbar">
        <div className="searchbar">
          <select className="city" value={city} onChange={(e) => update({ city: e.target.value === home ? '' : e.target.value })} aria-label="Місто">
            {(cities.length ? cities : [city]).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="search" placeholder="Вулиця, район або опис" value={get('q')} onChange={(e) => update({ q: e.target.value })} />
        </div>
      </div>

      <div className="filter-bar">
        <Dropdown label={typeName} active={type !== 'apartment'}>
          <div className="seg">
            {TYPES.map(([v, text]) => (
              <button key={v} type="button" className={type === v ? 'on' : ''}
                onClick={() => update({ type: v === 'apartment' ? '' : v, ...(v === 'commercial' ? { rooms: '' } : {}) })}>{text}</button>
            ))}
          </div>
        </Dropdown>
        {type !== 'commercial' && (
          <Dropdown label="Кімнати" active={rooms.length}>
            <div className="seg">
              {ROOMS.map(([v, text]) => (
                <button key={v} type="button" className={rooms.includes(v) ? 'on' : ''} aria-pressed={rooms.includes(v)} onClick={() => toggleRoom(v)}>{text}</button>
              ))}
            </div>
          </Dropdown>
        )}
        <Dropdown label={`Ціна, ${unit}`} active={has('price')}>{range('price', 'Ціна')}</Dropdown>
        <Dropdown label="Площа" active={has('area')}>{range('area', 'Площа, м²')}</Dropdown>
        <Dropdown label="Поверх" active={has('floor') || get('not_first')}>
          {range('floor', 'Поверх')}
          {check('not_first', 'Не перший поверх')}
        </Dropdown>
        {check('with_photo', 'Тільки з фото')}
        <select className="sort" value={get('sort')} onChange={(e) => update({ sort: e.target.value })} aria-label="Сортування">
          <option value="">Спочатку нові</option>
          <option value="cheap">Спочатку дешевші</option>
          <option value="expensive">Спочатку дорожчі</option>
          <option value="area">Спочатку більші</option>
          {sale && <option value="sqm">Дешевші за м²</option>}
        </select>
      </div>

      {applied.length > 0 && (
        <div className="applied">
          {applied.map(([text, reset]) => (
            <button key={text} type="button" onClick={() => update(reset)} aria-label={`Прибрати фільтр: ${text}`}>{text} ✕</button>
          ))}
          <button type="button" onClick={() => setParams(get('city') ? { city } : {}, { replace: true })}>Скинути все</button>
        </div>
      )}

      <div className="catalog-head">
        <h2>{sale ? 'Продаж' : 'Оренда'} {TYPE_GENITIVE[type]} · {city}</h2>
        {items && <div className="muted">{items.length} {itemWord(type, items.length)}</div>}
      </div>

      {error && <p className="alert error">{error}</p>}
      {!items ? (
        <p className="muted">Завантаження…</p>
      ) : (
        <div className="cards-grid">
          {items.map((a) => <ApartmentCard key={a.id} apt={a} period={period} />)}
          {!items.length && <p className="empty">За цими умовами об’єктів немає. Приберіть частину фільтрів або оберіть інше місто.</p>}
        </div>
      )}
    </>
  );
}
