import { CATEGORIAS } from '../config';
import { ICONES_CATEGORIA, IconCheck } from './Icons';
import { CORES } from '../services/mapaCotia';

// Escolha do problema: 4 quadrados grandes (2 x 2), ícone na cor da categoria (as mesmas do mapa e do painel).
// O escolhido ganha borda na cor e um selo de check.
export default function CategoryPicker({ value, onChange }) {
  return (
    <div className="cats" role="radiogroup" aria-label="Tipo de problema">
      {CATEGORIAS.map((c) => {
        const ativo = value === c.id;
        const Icone = ICONES_CATEGORIA[c.id];
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            className={'cat' + (ativo ? ' is-active' : '')}
            style={{ '--cor': CORES[c.id] || '#185fa5' }}
            onClick={() => onChange(c.id)}
          >
            <span className="cat__icone"><Icone width={34} height={34} /></span>
            <span className="cat__nome">{c.rotulo}</span>
            {ativo && <span className="cat__ok" aria-hidden="true"><IconCheck width={16} height={16} /></span>}
          </button>
        );
      })}
    </div>
  );
}
