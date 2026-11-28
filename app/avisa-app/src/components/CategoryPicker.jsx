import { CATEGORIAS } from '../config';
import { ICONES_CATEGORIA } from './Icons';

export default function CategoryPicker({ value, onChange }) {
  return (
    <div className="cats" role="radiogroup" aria-label="Tipo de problema">
      {CATEGORIAS.map((c) => {
        const Icone = ICONES_CATEGORIA[c.id];
        const ativo = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            className={'cat' + (ativo ? ' is-active' : '')}
            onClick={() => onChange(c.id)}
          >
            <Icone width={36} height={36} />
            <span>{c.rotulo}</span>
          </button>
        );
      })}
    </div>
  );
}
