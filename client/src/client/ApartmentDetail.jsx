import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { TYPE_LABEL, floorLabel, priceLines, roomWord, roomsLabel } from '../propertyTypes.js';

const CONTACT = { name: 'Менеджер з нерухомості', agency: 'Агентство нерухомості', phone: '+380 50 123 45 67' };

const safeUrl = (u) => {
  try { return ['http:', 'https:'].includes(new URL(u).protocol) ? u : null; } catch { return null; }
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('uk-UA') : '');

export default function ApartmentDetail() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const [apt, setApt] = useState(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    setApt(null); setError(''); setIndex(0); setShowPhone(false); setMore(false);
    api.apartment(id).then(setApt).catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <>
        <Link to="/rent" className="back-link">← До оголошень</Link>
        <p className="alert error">{error}</p>
      </>
    );
  }
  if (!apt) return <p className="muted">Завантаження…</p>;

  const photos = apt.photos || [];
  const street = apt.address.split(',').slice(0, -1).join(',').trim() || apt.address;
  const go = (step) => setIndex((i) => (i + step + photos.length) % photos.length);
  const olxUrl = safeUrl(apt.olx_url);
  const type = apt.property_type || 'apartment';
  const hasRent = apt.price_per_month != null;
  const sale = apt.price_sale != null && (query.get('deal') === 'sale' || !hasRent);
  const { main, alt } = priceLines(apt, sale ? 'sale' : '');
  const or = sale ? '' : 'або ';
  const longDesc = (apt.description || '').length > 220;

  return (
    <div className="detail">
      <Link to={sale ? '/sale' : '/rent'} className="back-link">← {sale ? 'До продажу' : 'До оренди'}</Link>

      <div className="detail-grid">
        <div className="detail-main">
          <div className={`gallery${photos.length ? '' : ' empty-gallery'}`}>
            {photos.length > 0 ? (
              <>
                <img src={photos[index]} alt={`${street}, фото ${index + 1} з ${photos.length}`} />
                {photos.length > 1 && (
                  <>
                    <button type="button" className="gal-btn prev" onClick={() => go(-1)} aria-label="Попереднє фото">‹</button>
                    <button type="button" className="gal-btn next" onClick={() => go(1)} aria-label="Наступне фото">›</button>
                    <div className="gal-dots" aria-hidden="true">
                      {photos.map((_, i) => <span key={i} className={i === index ? 'on' : ''} />)}
                    </div>
                  </>
                )}
                <div className="gallery-count">{photos.length} фото</div>
              </>
            ) : (
              <span className="muted">Фото відсутні</span>
            )}
          </div>

          {photos.length > 1 && (
            <div className="thumbs">
              {photos.map((u, i) => (
                <button key={u} type="button" className={i === index ? 'on' : ''} onClick={() => setIndex(i)} aria-label={`Фото ${i + 1}`}>
                  <img src={u} alt="" />
                </button>
              ))}
            </div>
          )}

          <h2 className="detail-price">{main.text}<small> {main.unit}</small></h2>
          {alt && <p className="detail-price-alt">{or}{alt.text} {alt.unit}</p>}
          <p className="detail-address">{apt.address}</p>
          <div className="tags"><span>{TYPE_LABEL[type]}</span><span>{apt.city}</span></div>

          <dl className="detail-facts">
            <div><dt>{roomsLabel(type)}</dt><dd>{apt.rooms} {roomWord(type, apt.rooms)}</dd></div>
            <div><dt>Площа</dt><dd>{apt.area} м²</dd></div>
            <div><dt>{floorLabel(type)}</dt><dd>{apt.floor}</dd></div>
          </dl>

          <h3 className="detail-sub">Деталі</h3>
          <dl className="detail-list">
            <div><dt>Тип</dt><dd>{TYPE_LABEL[type]}</dd></div>
            <div><dt>{sale ? 'Угода' : 'Оренда'}</dt><dd>{sale ? 'продаж' : 'помісячно'}</dd></div>
            <div><dt>Статус</dt><dd><span className="badge available">Вільна</span></dd></div>
            {apt.created_at && <div><dt>Додано</dt><dd>{fmtDate(apt.created_at)}</dd></div>}
          </dl>

          {apt.description && (
            <>
              <h3 className="detail-sub">Опис</h3>
              <p className={`detail-desc${longDesc && !more ? ' clamp' : ''}`}>{apt.description}</p>
              {longDesc && (
                <button type="button" className="btn" onClick={() => setMore((v) => !v)}>
                  {more ? 'Згорнути' : 'Показати більше'}
                </button>
              )}
            </>
          )}
        </div>

        <aside className="detail-side">
          <div className="contact-card">
            <div className="contact-price">{main.text}<small> {main.unit}</small></div>
            {alt && <div className="contact-alt">{or}{alt.text} {alt.unit}</div>}
            {olxUrl ? (
              <a className="btn olx-btn wide" href={olxUrl} target="_blank" rel="noopener noreferrer">
                <span aria-hidden="true">🌐</span> Контакти на olx.ua
              </a>
            ) : (
              <>
                <div className="contact-person">
                  <div className="avatar" aria-hidden="true">{CONTACT.name[0]}</div>
                  <div>
                    <div className="contact-name">{CONTACT.name}</div>
                    <div className="muted small">{CONTACT.agency}</div>
                  </div>
                </div>
                {showPhone ? (
                  <a className="btn primary wide" href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a>
                ) : (
                  <button type="button" className="btn primary wide" onClick={() => setShowPhone(true)}>Показати телефон</button>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
