import type { Bolsillo } from '../../types';
import { BOLSILLOS, NOMBRE_BOLSILLO } from '../../lib/regla';

/** Colores de cada bolsillo: `fuerte` lo pagado, `medio` lo pendiente y `suave` lo que queda. */
export const COLOR_BOLSILLO: Record<Bolsillo, { fuerte: string; medio: string; suave: string }> = {
  fijo: { fuerte: '#257de0', medio: '#9dc8f7', suave: '#e6f1fd' },
  gusto: { fuerte: '#f47230', medio: '#fbc09f', suave: '#fdece3' },
  inversion: { fuerte: '#00b894', medio: '#8fdccb', suave: '#ddf5f0' },
};

export function PuntoBolsillo({ bolsillo }: { bolsillo: Bolsillo }) {
  return (
    <span
      aria-hidden
      className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
      style={{ backgroundColor: COLOR_BOLSILLO[bolsillo].fuerte }}
    />
  );
}

/** Tres botones para elegir a qué bolsillo va un gasto. `valor` null: ninguno marcado. */
export function SelectorBolsillo({
  valor,
  onChange,
  compacto = false,
}: {
  valor: Bolsillo | null;
  onChange: (bolsillo: Bolsillo) => void;
  compacto?: boolean;
}) {
  return (
    <div className={compacto ? 'flex flex-wrap gap-1.5' : 'grid grid-cols-3 gap-2'}>
      {BOLSILLOS.map((b) => (
        <button
          key={b}
          type="button"
          aria-pressed={valor === b}
          onClick={() => onChange(b)}
          className={`flex items-center justify-center gap-1.5 rounded-lg border font-medium transition ${
            compacto ? 'px-2.5 py-1 text-xs' : 'px-2 py-2 text-sm'
          } ${
            valor === b
              ? 'border-slate-800 bg-slate-800 text-white'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PuntoBolsillo bolsillo={b} />
          {NOMBRE_BOLSILLO[b]}
        </button>
      ))}
    </div>
  );
}
