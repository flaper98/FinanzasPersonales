import type { Bolsillo } from '../../types';
import type { PlanMes } from '../../lib/regla';
import { BOLSILLOS, NOMBRE_BOLSILLO, REGLA, soles } from '../../lib/regla';
import { COLOR_BOLSILLO, PuntoBolsillo } from '../common/SelectorBolsillo';

function estado(plan: PlanMes, bolsillo: Bolsillo): { texto: string; alerta: boolean } {
  const b = plan.bolsillos[bolsillo];
  const paso = plan.momento === 'pasado';
  if (bolsillo === 'inversion') {
    if (b.usado >= b.limite) return { texto: 'Meta cumplida', alerta: false };
    return { texto: `${paso ? 'Te faltó' : 'Te falta'} apartar ${soles(b.limite - b.usado)}`, alerta: false };
  }
  // En gustos el tope puede ser menor al 20% si los gastos fijos se pasaron.
  const queda = bolsillo === 'gusto' ? plan.topeGustos - b.usado : b.queda;
  if (queda < 0) return { texto: `Te pasaste ${soles(-queda)}`, alerta: true };
  return { texto: `${paso ? 'Te sobraron' : 'Te quedan'} ${soles(queda)}`, alerta: false };
}

function Medidor({ plan, bolsillo }: { plan: PlanMes; bolsillo: Bolsillo }) {
  const b = plan.bolsillos[bolsillo];
  const color = COLOR_BOLSILLO[bolsillo];
  const escala = Math.max(b.limite, b.usado, 1);
  const pct = (n: number) => `${(n / escala) * 100}%`;
  const sePaso = b.usado > b.limite;
  return (
    <div
      role="img"
      aria-label={`${NOMBRE_BOLSILLO[bolsillo]}: ${soles(b.usado)} de ${soles(b.limite)}`}
      className="relative h-3 rounded-full overflow-hidden flex gap-0.5"
      style={{ backgroundColor: color.suave }}
    >
      {b.pagado > 0 && <div style={{ width: pct(b.pagado), backgroundColor: color.fuerte }} />}
      {b.pendiente > 0 && <div style={{ width: pct(b.pendiente), backgroundColor: color.medio }} />}
      {sePaso && <div className="absolute inset-y-0 w-0.5 bg-slate-900" style={{ left: pct(b.limite) }} />}
    </div>
  );
}

/** Las tres partes de la regla 70/20/10: cuánto toca, cuánto se usó y cuánto queda. */
export function BolsillosDelMes({ plan, onVer }: { plan: PlanMes; onVer: (bolsillo: Bolsillo) => void }) {
  return (
    <section>
      <h3 className="font-semibold text-slate-800 mb-3">
        {plan.momento === 'pasado' ? 'Así se repartieron' : 'Así se reparten'} tus {soles(plan.ingresos)} del mes
      </h3>
      <div className="grid gap-3 md:grid-cols-3">
        {BOLSILLOS.map((bolsillo) => {
          const b = plan.bolsillos[bolsillo];
          const { texto, alerta } = estado(plan, bolsillo);
          return (
            <div key={bolsillo} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <PuntoBolsillo bolsillo={bolsillo} />
                {NOMBRE_BOLSILLO[bolsillo]}
                <span className="text-slate-400 font-normal">{REGLA[bolsillo] * 100}%</span>
              </div>
              <div className="mt-1 text-2xl font-semibold text-slate-900">{soles(b.limite)}</div>
              <div className={`text-sm mb-3 ${alerta ? 'text-rose-700 font-medium' : 'text-slate-600'}`}>
                {alerta && <span aria-hidden>⚠ </span>}
                {texto}
              </div>
              <Medidor plan={plan} bolsillo={bolsillo} />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: COLOR_BOLSILLO[bolsillo].fuerte }} />
                  {bolsillo === 'inversion' ? 'Apartado' : 'Pagado'} {soles(b.pagado)}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: COLOR_BOLSILLO[bolsillo].medio }} />
                  Por pagar {soles(b.pendiente)}
                </span>
              </div>
              {bolsillo === 'gusto' && plan.topeGustos < b.limite && (
                <p className="mt-2 text-xs text-slate-600">
                  Tu tope bajó a {soles(plan.topeGustos)} porque los gastos fijos se pasaron.
                </p>
              )}
              <button
                onClick={() => onVer(bolsillo)}
                className="mt-3 self-start text-sm font-medium text-brand-600 hover:underline"
              >
                Ver gastos
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
