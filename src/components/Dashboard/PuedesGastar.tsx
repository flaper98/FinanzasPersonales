import type { PlanMes } from '../../lib/regla';
import { soles } from '../../lib/regla';

function motivo(plan: PlanMes): string {
  const { fijo, gusto } = plan.bolsillos;
  const recortado = plan.topeGustos < gusto.limite && fijo.usado > 0;

  if (plan.momento === 'pasado') {
    return plan.porPagar > 0
      ? `Quedaron ${soles(plan.porPagar)} sin marcar como pagados.`
      : 'Abajo ves cómo repartiste tu dinero ese mes.';
  }
  if (plan.gustosDelMes <= 0) {
    if (gusto.usado > 0) return 'Ya gastaste o comprometiste todo lo que tenías para gustos este mes.';
    return 'Tus gastos fijos se llevan casi todo lo que ganas, así que no queda para gustos.';
  }
  if (plan.momento === 'futuro') {
    return 'Es lo que te quedaría para gustos si cobras todo lo que esperas ese mes.';
  }
  const alCobrar = Math.min(plan.gustosDelMes, plan.libre + plan.porCobrar);
  if (plan.gustosHoy <= 0) {
    return plan.porCobrar > 0 && alCobrar > 0
      ? `Todavía no: lo que tienes hace falta para tus pagos. Cuando cobres los ${soles(plan.porCobrar)} que faltan, podrás gastar hasta ${soles(alCobrar)}.`
      : 'Lo que tienes hace falta para tus pagos. Mejor no gastes en gustos por ahora.';
  }
  if (plan.gustosHoy < plan.gustosDelMes) {
    return `Es lo que te sobra hoy después de separar tus pagos y tu inversión.${
      plan.porCobrar > 0 && alCobrar > plan.gustosHoy ? ` Cuando cobres lo que falta, sube a ${soles(alCobrar)}.` : ''
    }`;
  }
  return recortado
    ? 'Tus pagos y tu inversión ya están cubiertos. Bajé tus gustos porque tus gastos fijos pasaron el 70%.'
    : 'Es lo que te queda de tu 20% para gustos. Tus pagos y tu inversión ya están cubiertos.';
}

function ritmo(plan: PlanMes): string | null {
  if (plan.momento !== 'actual' || plan.gustosHoy <= 0) return null;
  if (plan.diasRestantes <= 1) return 'Es el último día del mes.';
  return plan.diasRestantes > 10
    ? `Unos ${soles(Math.floor(plan.gustosHoy / (plan.diasRestantes / 7)))} por semana hasta fin de mes.`
    : `Unos ${soles(Math.floor(plan.gustosHoy / plan.diasRestantes))} por día hasta fin de mes (${plan.diasRestantes} días).`;
}

interface Fila {
  texto: string;
  valor: string;
  fuerte?: boolean;
}

function filas(plan: PlanMes): Fila[] {
  const { fijo, gusto, inversion } = plan.bolsillos;
  if (plan.momento === 'pasado') {
    return [
      { texto: 'Ingresos del mes', valor: soles(plan.ingresos) },
      { texto: 'Pagaste en gastos fijos', valor: soles(fijo.pagado) },
      { texto: 'Pagaste en gustos', valor: soles(gusto.pagado) },
      { texto: 'Invertiste', valor: soles(inversion.pagado) },
    ];
  }
  if (plan.momento === 'futuro') {
    return [
      { texto: 'Ingresos que esperas', valor: soles(plan.ingresos) },
      { texto: 'Gastos fijos', valor: `− ${soles(fijo.usado)}` },
      { texto: 'Para invertir', valor: `− ${soles(Math.max(inversion.usado, inversion.usado + plan.invertirFalta))}` },
      { texto: 'Tope para gustos', valor: soles(plan.topeGustos), fuerte: true },
      { texto: 'Gustos ya anotados', valor: `− ${soles(gusto.usado)}` },
    ];
  }
  return [
    { texto: 'Tienes ahora', valor: soles(plan.tienes) },
    { texto: 'Te falta pagar este mes', valor: `− ${soles(plan.porPagar)}` },
    { texto: 'Te falta apartar para invertir', valor: `− ${soles(plan.invertirFalta)}` },
    { texto: 'Te queda libre', valor: soles(plan.libre), fuerte: true },
    { texto: 'Te queda de tus gustos del mes', valor: soles(plan.gustosDelMes), fuerte: true },
  ];
}

/** El número principal de la página: cuánto se puede gastar hoy en gustos, y de dónde sale. */
export function PuedesGastar({
  plan,
  nombreMes,
  onRegistrarIngreso,
}: {
  plan: PlanMes;
  nombreMes: string;
  onRegistrarIngreso: () => void;
}) {
  if (plan.ingresos <= 0) {
    return (
      <section className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white">
        <h3 className="text-xl font-semibold">¿Cuánto ganas este mes?</h3>
        <p className="mt-2 text-slate-300 max-w-xl">
          Registra tus ingresos y los reparto solo: 70% para gastos fijos, 20% para gustos y 10% para invertir. Con eso
          te digo cuánto puedes gastar.
        </p>
        <button
          onClick={onRegistrarIngreso}
          className="mt-5 px-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm font-semibold hover:bg-slate-100"
        >
          Registrar un ingreso
        </button>
      </section>
    );
  }

  const titulo =
    plan.momento === 'pasado'
      ? `Cerraste ${nombreMes} con`
      : plan.momento === 'futuro'
        ? `En ${nombreMes} podrás gastar en gustos`
        : 'Hoy puedes gastar en gustos';
  const monto =
    plan.momento === 'pasado' ? plan.tienes : plan.momento === 'futuro' ? plan.gustosDelMes : plan.gustosHoy;
  const porTiempo = ritmo(plan);

  return (
    <section className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white grid gap-6 md:grid-cols-[1.2fr_1fr] md:gap-10">
      <div>
        <h3 className="text-base font-medium text-slate-300">{titulo}</h3>
        <div className="mt-1 text-5xl sm:text-6xl font-semibold tracking-tight">{soles(monto)}</div>
        {porTiempo && <p className="mt-3 text-lg text-slate-100">{porTiempo}</p>}
        <p className="mt-2 text-sm text-slate-300 max-w-md">{motivo(plan)}</p>
      </div>
      <div className="md:border-l md:border-white/15 md:pl-10">
        <h4 className="text-sm font-medium text-slate-300 mb-2">
          {plan.momento === 'pasado' ? 'Resumen' : 'De dónde sale'}
        </h4>
        <dl className="text-sm">
          {filas(plan).map((f) => (
            <div key={f.texto} className="flex items-baseline justify-between gap-4 py-1.5 border-b border-white/10">
              <dt className={f.fuerte ? 'text-white font-medium' : 'text-slate-300'}>{f.texto}</dt>
              <dd className={`tabular-nums whitespace-nowrap ${f.fuerte ? 'font-semibold' : ''}`}>{f.valor}</dd>
            </div>
          ))}
        </dl>
        {plan.momento === 'actual' && (
          <p className="mt-2 text-xs text-slate-400">Uso el menor de los dos últimos, para no tocar tus pagos.</p>
        )}
      </div>
    </section>
  );
}
