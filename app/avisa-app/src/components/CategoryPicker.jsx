import { CATEGORIAS } from '../config';
import { ICONES_CATEGORIA, IconCheck } from './Icons';

export default function CategoryPicker({ value, onChange }) {
  return (
    <div className="cats" role="radiogroup" aria-label="Tipo de problema">
      {CATEGORIAS.map((c) => {
        const ativo = value === c.id;
        const Icone = ativo ? IconCheck : ICONES_CATEGORIA[c.id];
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            className={'cat' + (ativo ? ' is-active' : '')}
            onClick={() => onChange(c.id)}
          >
            <Icone width={22} height={22} />
            <span>{c.rotulo}</span>
          </button>
        );
      })}
    </div>
  );
}
