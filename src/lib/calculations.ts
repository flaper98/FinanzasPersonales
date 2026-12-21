import type {
  Cuotas,
  Egreso,
  Ingreso,
  ItemProforma,
  MonthData,
  Prestamo,
  Proforma,
} from '../types';
import { advanceIsoDateByMonth } from './monthUtils';
import { newId } from './id';

/** Alterna Cobrado/No Cobrado para un ingreso. */
export function toggleEstadoIngreso(ingreso: Ingreso): Ingreso {
  return { ...ingreso, estado: ingreso.estado === 'COBRADO' ? 'NO COBRADO' : 'COBRADO' };
}

export function cuotasPorPagar(cuotasTotales: Cuotas, cuotaActual: Cuotas): Cuotas {
  if (cuotasTotales === 'siempre' || cuotaActual === 'siempre') return 'siempre';
  return Math.max(cuotasTotales - cuotaActual, 0);
}

export function esFinalizado(cuotasTotales: Cuotas, cuotaActual: Cuotas): boolean {
  if (cuotasTotales === 'siempre' || cuotaActual === 'siempre') return false;
  return cuotaActual >= cuotasTotales;
}

/**
 * Alterna Pagado/No Pagado. Esto es solo el registro de si ya se pagó este
 * mes: la cuota NO se mueve acá, sino al crear un mes nuevo (ver
 * `arrastrarEgresosFijos`), para que "cuota 5/10" avance a "6/10" una sola
 * vez por mes sin importar cuántas veces se alterne Pagado/No Pagado.
 */
export function toggleAccion(egreso: Egreso): Egreso {
  return { ...egreso, accion: egreso.accion === 'NO PAGADO' ? 'PAGADO' : 'NO PAGADO' };
}

export interface DashboardTotals {
  saldoInicial: number;
  totalIngresos: number;
  totalEgresos: number;
  /** Saldo inicial + ingresos totales - egresos totales (proyectado, sin importar si ya se cobraron/pagaron). */
  balanceProyectado: number;
  montoCobrado: number;
  montoPorCobrar: number;
  montoPagado: number;
  montoPendiente: number;
  /** Saldo inicial + Cobrado - Pagado: el saldo real disponible en este momento. */
  saldoReal: number;
  pctPagado: number;
  pctCobrado: number;
}

export function dashboardTotals(month: MonthData | undefined): DashboardTotals {
  const saldoInicial = month?.saldoInicial ?? 0;
  const ingresos = month?.ingresos ?? [];
  const egresos = month?.egresos ?? [];

  const totalIngresos = ingresos.reduce((sum, i) => sum + i.monto, 0);
  const totalEgresos = egresos.reduce((sum, e) => sum + e.monto, 0);

  const montoCobrado = ingresos.filter((i) => i.estado === 'COBRADO').reduce((sum, i) => sum + i.monto, 0);
  const montoPorCobrar = totalIngresos - montoCobrado;

  const montoPagado = egresos.filter((e) => e.accion === 'PAGADO').reduce((sum, e) => sum + e.monto, 0);
  const montoPendiente = totalEgresos - montoPagado;

  const pctPagado = totalEgresos > 0 ? (montoPagado / totalEgresos) * 100 : 0;
  const pctCobrado = totalIngresos > 0 ? (montoCobrado / totalIngresos) * 100 : 0;

  return {
    saldoInicial,
    totalIngresos,
    totalEgresos,
    balanceProyectado: saldoInicial + totalIngresos - totalEgresos,
    montoCobrado,
    montoPorCobrar,
    montoPagado,
    montoPendiente,
    saldoReal: saldoInicial + montoCobrado - montoPagado,
    pctPagado,
    pctCobrado,
  };
}

/**
 * Arma los egresos que deben arrastrarse a un mes nuevo: solo FIJO, no
 * finalizados. La cuota actual avanza +1 acá (una sola vez por mes creado,
 * ej. 5/10 en julio pasa a 6/10 en agosto, sin importar si se marcó
 * Pagado), fecha avanzada un mes y acción reiniciada a NO PAGADO.
 */
export function arrastrarEgresosFijos(mesAnterior: MonthData | undefined): Egreso[] {
  const egresos = mesAnterior?.egresos ?? [];
  return egresos
    .filter((e) => e.tipo === 'FIJO' && !e.finalizado)
    .map((e) => {
      const cuotaActual = typeof e.cuotaActual === 'number' ? e.cuotaActual + 1 : e.cuotaActual;
      return {
        ...e,
        id: newId(),
        cuotaActual,
        fecha: advanceIsoDateByMonth(e.fecha),
        accion: 'NO PAGADO',
        finalizado: esFinalizado(e.cuotasTotales, cuotaActual),
      };
    });
}

/**
 * Arma los ingresos que deben arrastrarse a un mes nuevo: solo los marcados
 * como fijos (ej. sueldo mensual). Se copian con el mismo monto, fecha
 * avanzada un mes (si estaba definida) y estado reiniciado a NO COBRADO.
 */
export function arrastrarIngresosFijos(mesAnterior: MonthData | undefined): Ingreso[] {
  const ingresos = mesAnterior?.ingresos ?? [];
  return ingresos
    .filter((i) => i.fijo)
    .map((i) => ({
      ...i,
      id: newId(),
      fecha: i.fecha ? advanceIsoDateByMonth(i.fecha) : null,
      estado: 'NO COBRADO',
    }));
}

/**
 * Aplica (o revierte) el pago de una cuota a un préstamo vinculado: reparte
 * `monto` entre capital e interés en proporción a `interesPendiente /
 * saldoCapital` (la misma proporción de todo el saldo pendiente, ya que no
 * tenemos el desglose exacto de cada cuota del banco) y avanza (o retrocede)
 * `cuotaActual` en 1. `direccion` es 1 al marcar Pagado y -1 al revertir a
 * No Pagado — como el reparto es proporcional, revertir reconstruye
 * exactamente los montos originales (la proporción no cambia con pagos).
 */
export function aplicarPagoAPrestamo(prestamo: Prestamo, monto: number, direccion: 1 | -1): Prestamo {
  const ratio = prestamo.saldoCapital > 0 ? prestamo.interesPendiente / prestamo.saldoCapital : 0;
  const capitalPortion = monto / (1 + ratio);
  const interesPortion = monto - capitalPortion;
  return {
    ...prestamo,
    saldoCapital: Math.max(prestamo.saldoCapital - direccion * capitalPortion, 0),
    interesPendiente: Math.max(prestamo.interesPendiente - direccion * interesPortion, 0),
    cuotaActual: Math.min(Math.max(prestamo.cuotaActual + direccion, 0), prestamo.cuotasTotales),
  };
}

export function totalItemProforma(item: ItemProforma): number {
  return item.cantidad * item.precioUnitario;
}

export function totalProforma(items: ItemProforma[]): number {
  return items.reduce((sum, i) => sum + totalItemProforma(i), 0);
}

/**
 * Sugiere el siguiente número correlativo-año a partir de las proformas ya
 * guardadas de este año (ej. si la última fue "040-2026", sugiere
 * "041-2026"). Si no hay ninguna todavía este año, empieza en "001-{año}".
 */
export function siguienteNumeroProforma(proformas: Proforma[]): string {
  const anioActual = new Date().getFullYear();
  let maxCorrelativo = 0;
  for (const p of proformas) {
    const match = p.numero.match(/^(\d+)-(\d{4})$/);
    if (match && Number(match[2]) === anioActual) {
      maxCorrelativo = Math.max(maxCorrelativo, Number(match[1]));
    }
  }
  return `${(maxCorrelativo + 1).toString().padStart(3, '0')}-${anioActual}`;
}

