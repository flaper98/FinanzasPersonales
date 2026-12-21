import type { PlanMes } from '../../lib/regla';
import { soles } from '../../lib/regla';
import type { FilaSobrante, PlanSobrante } from '../../lib/sobrante';

const ETIQUETA: Record<FilaSobrante['tipo'], { texto: string; accion?: string }> = {
  deuda: { texto: 'Mejora tu deuda', accion: 'Ya lo aboné' },
  ahorro: { texto: 'Ahorra o invierte', accion: 'Ya lo guardé' },
  necesidad: { texto: 'Gasta en algo útil' },
};

function disponible(plan: PlanMes, sobrante: PlanSobrante): string {
  if (sobrante.porUsar < 1) return 'Ya usaste todo lo que te sobraba. Bien hecho.';
  if (sobrante.hoy >= sobrante.porUsar) return 'Ya lo tienes en la mano, con tus pagos, tu inversión y tus gustos separados.';
  if (plan.porCobrar > 0) {
    return sobrante.hoy >= 1
      ? `Hoy puedes usar ${soles(Math.floor(sobrante.hoy))}. El resto, cuando cobres los ${soles(plan.porCobrar)} que faltan.`
      : `Podrás usarlo así cuando cobres los ${soles(plan.porCobrar)} que faltan.`;
  }
  return sobrante.hoy >= 1
    ? `Hoy puedes usar ${soles(Math.floor(sobrante.hoy))}: es lo que tienes en la mano.`
    : 'Debería sobrarte, pero hoy ese dinero no está. Revisa con cuánto empezaste el mes, arriba a la derecha.';
}

/** Qué hacer con lo que sobra del 70% cuando los gastos fijos no lo usan todo. */
export function Sobrante({
  plan,
  sobrante,
  onHecho,
}: {
  plan: PlanMes;
  sobrante: PlanSobrante;
  onHecho: (fila: FilaSobrante) => void;
}) {
  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <h3 className="font-semibold text-slate-800">
        {sobrante.porUsar >= 1
          ? `Te sobran ${soles(Math.floor(sobrante.porUsar))} de tu 70% para gastos fijos`
          : 'Lo que te sobró de tu 70% para gastos fijos'}
      </h3>
      <p className="text-sm text-slate-500">{disponible(plan, sobrante)}</p>
      {sobrante.filas.length > 0 && (
        <>
          <h4 className="mt-4 text-sm font-medium text-slate-700">Te recomiendo, en este orden:</h4>
          <ol className="divide-y divide-slate-100">
            {sobrante.filas.map((fila, i) => (
              <li key={fila.tipo} className="flex gap-3 py-3">
                <span
                  aria-hidden
                  className={`mt-0.5 w-6 h-6 shrink-0 grid place-items-center rounded-full text-xs font-bold ${
                    fila.hecho ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-white'
                  }`}
                >
                  {fila.hecho ? '✓' : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500">{ETIQUETA[fila.tipo].texto}</div>
                  <div className="text-sm font-medium text-slate-800">{fila.titulo}</div>
                  <p className="text-sm text-slate-500">{fila.detalle}</p>
                  {!fila.hecho && sobrante.hoy >= 1 && ETIQUETA[fila.tipo].accion && (
                    <button
                      onClick={() => onHecho(fila)}
                      className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {ETIQUETA[fila.tipo].accion}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {sobrante.reservado >= 1 && (
        <p className="text-xs text-slate-500">
          Aparte dejé {soles(Math.round(sobrante.reservado))} para gastos del día a día que aún pueden venir, según lo
          que gastaste el mes pasado.
        </p>
      )}
    </section>
  );
}
