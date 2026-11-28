import { useState } from 'react';

export default function SenhaInput({ rotulo, value, onChange, autoComplete, placeholder }) {
  const [visivel, setVisivel] = useState(false);
  return (
    <label className="field">
      <span>{rotulo}</span>
      <div className="senha">
        <input type={visivel ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} />
        <button type="button" className="senha__btn" aria-pressed={visivel} onClick={() => setVisivel((v) => !v)}>
          {visivel ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
    </label>
  );
}
