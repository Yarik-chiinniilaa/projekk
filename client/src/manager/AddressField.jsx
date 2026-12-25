import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function AddressField({ value, onChange }) {
  const [cities, setCities] = useState([]);
  const [picked, setPicked] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.cities().then(setCities).catch((e) => setMessage(e.message));
  }, []);

  const cut = value.lastIndexOf(', ');
  const tail = value.slice(cut < 0 ? 0 : cut + 2);
  const known = cities.includes(tail);
  const city = known ? tail : picked;
  const street = known ? value.slice(0, Math.max(cut, 0)) : value;
  const join = (s, c) => onChange(s && c ? `${s}, ${c}` : s || c);

  const choose = (c) => { setPicked(c); join(street, c); };

  const add = async () => {
    try {
      const added = await api.addCity(name);
      setCities((list) => [...list, added.name].sort((a, b) => a.localeCompare(b, 'uk')));
      setPicked(added.name);
      join(street, added.name);
      setName('');
      setMessage(`Місто «${added.name}» додано`);
    } catch (e) {
      setMessage(e.message);
    }
  };

  return (
    <>
      <label>
        <span>Місто *</span>
        <select required value={city} onChange={(e) => choose(e.target.value)}>
          <option value="">— оберіть —</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <div className="dd-row">
        <input value={name} placeholder="Немає в списку? Нове місто" aria-label="Назва нового міста"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn" disabled={!name.trim()} onClick={add}>Додати місто</button>
      </div>
      {message && <span className="muted small" role="status">{message}</span>}
      <label>
        <span>Вулиця, будинок, квартира *</span>
        <input required value={street} onChange={(e) => join(e.target.value, city)} />
      </label>
    </>
  );
}
