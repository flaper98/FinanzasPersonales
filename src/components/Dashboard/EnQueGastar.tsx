import { useMemo, useState } from 'react';
import type { Bolsillo } from '../../types';
import type { Clasificador, IdeaGasto, PlanMes, Veredicto } from '../../lib/regla';
import { evaluarGasto, soles } from '../../lib/regla';
import { SelectorBolsillo } from '../common/SelectorBolsillo';

const ESTILO: Record<Veredicto['nivel'], { caja: string; icono: string }> = {
  si: { caja: 'bg-emerald-50 border-emerald-200 text-emerald-900', icono: '✓' },
  espera: { caja: 'bg-amber-50 border-amber-200 text-amber-900', icono: '⏳' },
  no: { caja: 'bg-rose-50 border-rose-200 text-rose-900', icono: '✕' },
};

/** Responde "¿me alcanza para…?" y propone en qué usar lo que queda para gustos. */
export function EnQueGastar({
  plan,
  ideas,
  clasificar,
  onRegistrar,
}: {
  plan: PlanMes;
  ideas: IdeaGasto[];
  clasificar: Clasificador;
  onRegistrar: (gasto: { detalle: string; monto: number; bolsillo: Bolsillo }) => void;
}) {
  const [detalle, setDetalle] = useState('');
  const [monto, setMonto] = useState('');
  const [elegido, setElegido] = useState<Bolsillo | null>(null);

  const sugerido = useMemo(() => clasificar({ detalle, tipo: 'NO FIJO' }).bolsillo, [clasificar, detalle]);
  const bolsillo = elegido ?? sugerido;
  const valor = parseFloat(monto) || 0;
  const veredicto = valor > 0 ? evaluarGasto(plan, valor, bolsillo) : null;

  function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (valor <= 0 || !detalle.trim()) return;
    onRegistrar({ detalle: detalle.trim(), monto: valor, bolsillo });
    setDetalle('');
    setMonto('');
    setElegido(null);
  }

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      <form onSubmit={registrar} className="space-y-3">
        <div>
          <h3 className="font-semibold text-slate-800">¿Me alcanza para…?</h3>
          <p className="text-sm text-slate-500">Escribe qué quieres comprar y cuánto cuesta antes de gastar.</p>
        </div>
        <div className="grid grid-cols-[1fr_7.5rem] gap-2">
          <input
            aria-label="Qué quieres comprar"
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder="Zapatillas"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <input
            aria-label="Cuánto cuesta, en soles"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="S/ 250"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <SelectorBolsillo valor={detalle.trim() || elegido ? bolsillo : null} onChange={setElegido} compacto />
        {veredicto && (
          <div role="status" className={`rounded-lg border px-4 py-3 ${ESTILO[veredicto.nivel].caja}`}>
            <div className="font-semibold">
              <span aria-hidden>{ESTILO[veredicto.nivel].icono} </span>
              {veredicto.titulo}
            </div>
            <p className="text-sm mt-0.5">{veredicto.detalle}</p>
            <button
              type="submit"
              disabled={!detalle.trim()}
              title={detalle.trim() ? undefined : 'Escribe qué es para poder registrarlo'}
              className="mt-2 text-sm font-semibold underline underline-offset-2 disabled:opacity-50 disabled:no-underline"
            >
              Ya lo compré, regístralo
            </button>
          </div>
        )}
      </form>

      {ideas.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <h3 className="font-semibold text-slate-800">En qué puedes gastar</h3>
          <p className="text-sm text-slate-500 mb-2">
            {ideas[0].deTuHistorial
              ? ideas.some((idea) => idea.alcanza)
                ? 'Tus gustos de siempre, con lo que sueles gastar en cada uno.'
                : 'Por ahora, en ninguno de tus gustos de siempre.'
              : `Una forma de repartir tus ${soles(plan.gustosHoy)}. Cuando registres tus gustos, te sugeriré los tuyos.`}
          </p>
          <ul className="divide-y divide-slate-100">
            {ideas.map((idea) => (
              <li key={idea.nombre} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-slate-700">{idea.nombre}</span>
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <span className="text-slate-600 tabular-nums">
                    {idea.deTuHistorial ? soles(Math.round(idea.monto)) : `hasta ${soles(idea.monto)}`}
                  </span>
                  {idea.deTuHistorial && (
                    <span className={`text-xs font-semibold ${idea.alcanza ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {idea.alcanza ? '✓ Te alcanza' : 'Por ahora no'}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
