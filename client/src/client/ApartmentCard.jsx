import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TYPE_LABEL, floorLabel, priceLines, roomWord } from '../propertyTypes.js';

export default function ApartmentCard({ apt, period = '' }) {
  const photos = apt.photos?.length ? apt.photos : apt.photo ? [apt.photo] : [];
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const type = apt.property_type || 'apartment';
  const { main, alt } = priceLines(apt, period);
  const open = () => navigate(`/apartment/${apt.id}${period === 'sale' ? '?deal=sale' : ''}`);
  const street = apt.address.split(',').slice(0, -1).join(',').trim() || apt.address;
  const go = (step) => setIndex((i) => (i + step + photos.length) % photos.length);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

  return (
    <article
      className="apt-card clickable"
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); }}
    >
      <div className={`apt-photo${photos.length ? ' has-photo' : ''}`}>
        {photos.length > 0 && <img className="apt-img" src={photos[index]} alt={`${street}, фото ${index + 1} з ${photos.length}`} loading="lazy" />}
        <div className="apt-rooms" aria-label={`${apt.rooms} ${roomWord(type, apt.rooms)}`}>
          <span className="apt-rooms-num">{apt.rooms}</span>
          <span className="apt-rooms-word">{roomWord(type, apt.rooms)}</span>
        </div>
        {photos.length > 1 && (
          <>
            <button type="button" className="gal-btn prev" onClick={stop(() => go(-1))} aria-label="Попереднє фото">‹</button>
            <button type="button" className="gal-btn next" onClick={stop(() => go(1))} aria-label="Наступне фото">›</button>
            <div className="gal-dots" aria-hidden="true">
              {photos.map((_, i) => <span key={i} className={i === index ? 'on' : ''} />)}
            </div>
          </>
        )}
        <div className="apt-prices">
          {main && <div className="apt-price">{main.text}<small> {main.unit}</small></div>}
          {alt && <div className="apt-price alt">{alt.text}<small> {alt.unit}</small></div>}
        </div>
      </div>
      <div className="apt-details">
        <h3 className="apt-address">{street}</h3>
        <div className="apt-city">{TYPE_LABEL[type]} · {apt.city}</div>
        <dl className="apt-facts">
          <div><dt>Площа</dt><dd>{apt.area} м²</dd></div>
          <div><dt>{floorLabel(type)}</dt><dd>{apt.floor}</dd></div>
        </dl>
        {apt.description && <p className="apt-desc">{apt.description}</p>}
      </div>
    </article>
  );
}
