import type { MonthData } from '../types';
import type { Deuda } from './deudas';
import { efectoAbono } from './deudas';
import { previousMonthKey } from './monthUtils';
import type { Clasificador, PlanMes } from './regla';
import { clave, soles } from './regla';

/** Meses de gastos fijos que debería cubrir el fondo de emergencia. */
const MESES_FONDO = 3;

/** Por debajo de esto no vale la pena repartir nada. */
const MINIMO = 20;

export interface FilaSobrante {
  tipo: 'deuda' | 'ahorro' | 'necesidad';
  monto: number;
  hecho: boolean;
  titulo: string;
  detalle: string;
  deuda?: Deuda;
}

export interface PlanSobrante {
  /** Lo que sobra del 70% este mes, sin contar lo que ya se usó siguiendo la recomendación. */
  porUsar: number;
  /** Cuánto de eso ya está en la mano, después de separar pagos, inversión y gustos. */
  hoy: number;
  /** Guardado para gastos del día a día que todavía pueden venir, según el mes pasado. */
  reservado: number;
  filas: FilaSobrante[];
}

export function nombreAbono(deuda: Deuda): string {
  return `Abono a ${deuda.nombre}`;
}

function esAbono(detalle: string): boolean {
  return /^abono\b/.test(clave(detalle));
}

/** Gastos fijos que no se repiten solos (mercado, pasajes, medicinas) y se van anotando durante el mes. */
function gastosDelDia(month: MonthData | undefined, clasificar: Clasificador): number {
  return (month?.egresos ?? [])
    .filter((e) => e.tipo === 'NO FIJO' && !esAbono(e.detalle) && clasificar(e).bolsillo === 'fijo')
    .reduce((s, e) => s + e.monto, 0);
}

function detalleDeuda(deuda: Deuda, monto: number): string {
  const razon =
    deuda.tipo === 'tarjeta'
      ? 'Las tarjetas suelen ser la deuda más cara cuando no pagas el total del mes.'
      : deuda.tcea !== null
        ? `Te cobra ${Math.round(deuda.tcea)}% al año: ningún ahorro seguro te paga tanto.`
        : 'Mientras antes la termines, antes te libras de esa cuota.';
  const efecto = deuda.prestamo ? efectoAbono(deuda.prestamo, monto) : null;
  if (!efecto || efecto.ahorro < 1) return razon;
  if (efecto.capitalNuevo <= 0) return `${razon} Con esto la terminas y te ahorras unos ${soles(Math.round(efecto.ahorro))} de intereses.`;
  const meses =
    efecto.mesesMenos > 0 ? ` y terminas ${efecto.mesesMenos} ${efecto.mesesMenos === 1 ? 'mes' : 'meses'} antes` : '';
  return `${razon} Te ahorras unos ${soles(Math.round(efecto.ahorro))} de intereses${meses}.`;
}

/**
 * Recomienda qué hacer con lo que sobra del 70% cuando los gastos fijos no lo usan todo. Con una deuda cara,
 * la mayor parte va a abonarla; si no, a completar el fondo de emergencia y luego a invertir.
 * null si no hay nada que repartir o si todavía no se registran gastos fijos (no se sabe cuánto sobra).
 */
export function planSobrante(
  months: Record<string, MonthData>,
  month: MonthData,
  plan: PlanMes,
  deudas: Deuda[],
  clasificar: Clasificador,
): PlanSobrante | null {
  const { fijo, gusto, inversion } = plan.bolsillos;
  const abonado = month.egresos
    .filter((e) => e.accion === 'PAGADO' && esAbono(e.detalle) && clasificar(e).bolsillo === 'fijo')
    .reduce((s, e) => s + e.monto, 0);
  const fijosSinAbonos = fijo.usado - abonado;
  if (plan.momento !== 'actual' || fijosSinAbonos <= 0) return null;

  const invertidoExtra = Math.max(inversion.usado - inversion.limite, 0);
  const gustosExtra = Math.max(gusto.usado - gusto.limite, 0);
  const reservado = Math.max(
    gastosDelDia(months[previousMonthKey(month.key)], clasificar) - gastosDelDia(month, clasificar),
    0,
  );
  const hecho = abonado + invertidoExtra;
  const porUsar = Math.max(fijo.limite - fijosSinAbonos - gustosExtra - reservado - hecho, 0);
  if (porUsar < MINIMO && hecho <= 0) return null;

  const hoy = Math.min(porUsar, Math.max(plan.libre - plan.gustosDelMes - reservado, 0));
  // Con lo que ya se hizo incluido, para que marcar un paso no cambie el monto de los demás.
  const base = hecho + (hoy >= MINIMO || hecho > 0 ? hoy : porUsar);

  const ahorrado = Object.values(months)
    .flatMap((m) => m.egresos)
    .filter((e) => e.accion === 'PAGADO' && clasificar(e).bolsillo === 'inversion')
    .reduce((s, e) => s + e.monto, 0);
  const metaFondo = fijosSinAbonos * MESES_FONDO;
  const fondoCompleto = ahorrado >= metaFondo;

  const deuda = deudas.find((d) => d.cara);
  const paraDeuda = deuda ? Math.min(Math.floor(base * 0.7), Math.ceil(deuda.saldo) + abonado) : 0;
  const paraNecesidad = Math.floor(base * (deuda ? 0.1 : 0.2));
  const paraAhorro = Math.floor(base - paraDeuda - paraNecesidad);

  const filas: FilaSobrante[] = [];
  const faltaDeuda = Math.floor(paraDeuda - abonado);
  if (deuda && faltaDeuda >= 1) {
    filas.push({
      tipo: 'deuda',
      monto: faltaDeuda,
      hecho: false,
      titulo: `Abona ${soles(faltaDeuda)} a ${deuda.nombre}`,
      detalle: detalleDeuda(deuda, faltaDeuda),
      deuda,
    });
  } else if (abonado > 0) {
    filas.push({
      tipo: 'deuda',
      monto: 0,
      hecho: true,
      titulo: `Ya abonaste ${soles(abonado)} a tu deuda`,
      detalle: 'Buen trabajo: cada abono te quita intereses.',
    });
  }

  const faltaAhorro = Math.floor(paraAhorro - invertidoExtra);
  if (faltaAhorro >= 1) {
    // Lo primero que se guarda cuenta para el 10% del mes: si falta, se suma aquí para que sea un solo depósito.
    const monto = faltaAhorro + plan.invertirFalta;
    const origen =
      plan.invertirFalta >= 1 ? `Son ${soles(plan.invertirFalta)} de tu 10% y ${soles(faltaAhorro)} de lo que te sobra. ` : '';
    filas.push({
      tipo: 'ahorro',
      monto,
      hecho: false,
      titulo: fondoCompleto
        ? `Invierte ${soles(monto)}`
        : `Guarda ${soles(monto)} en tu fondo de emergencia`,
      detalle: fondoCompleto
        ? `${origen}Tu fondo de emergencia ya está completo. Mira un depósito a plazo fijo o un fondo mutuo, y compara tasas antes de elegir.`
        : `${origen}La meta son ${MESES_FONDO} meses de gastos fijos: ${soles(metaFondo)}. Según tus egresos, llevas ${soles(ahorrado)}. Ponlo en una cuenta de ahorros que pague intereses y de donde puedas sacarlo.`,
    });
  } else if (invertidoExtra > 0) {
    filas.push({
      tipo: 'ahorro',
      monto: 0,
      hecho: true,
      titulo: `Ya guardaste ${soles(invertidoExtra)} extra`,
      detalle: 'Es dinero aparte de tu 10% del mes.',
    });
  }

  if (paraNecesidad >= 1) {
    filas.push({
      tipo: 'necesidad',
      monto: paraNecesidad,
      hecho: false,
      titulo: `Usa hasta ${soles(paraNecesidad)} en algo que necesites`,
      detalle: 'Salud, una reparación, una herramienta de trabajo o algo para la casa. Para gustos ya tienes tu 20%.',
    });
  }

  return { porUsar, hoy, reservado, filas };
}
