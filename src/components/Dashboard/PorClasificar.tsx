import type { Bolsillo, Egreso } from '../../types';
import { soles } from '../../lib/regla';
import { SelectorBolsillo } from '../common/SelectorBolsillo';

const MAXIMO = 5;

/** Gastos que no se reconocieron por el nombre: se cuentan como gustos hasta que el usuario diga qué son. */
export function PorClasificar({
  egresos,
  onElegir,
}: {
  egresos: Egreso[];
  onElegir: (id: string, bolsillo: Bolsillo) => void;
}) {
  if (egresos.length === 0) return null;
  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <h3 className="font-semibold text-slate-800">Ayúdame con estos gastos</h3>
      <p className="text-sm text-slate-500">
        No reconocí qué son, así que los conté como gustos. Dímelo una vez y lo recuerdo para los siguientes.
      </p>
      <ul className="mt-2 divide-y divide-slate-100">
        {egresos.slice(0, MAXIMO).map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <span className="text-sm">
              <span className="font-medium text-slate-800">{e.detalle}</span>{' '}
              <span className="text-slate-500">{soles(e.monto)}</span>
            </span>
            <SelectorBolsillo valor={null} onChange={(b) => onElegir(e.id, b)} compacto />
          </li>
        ))}
      </ul>
      {egresos.length > MAXIMO && (
        <p className="text-sm text-slate-500">Y {egresos.length - MAXIMO} más, que verás aquí al terminar estos.</p>
      )}
    </section>
  );
}
