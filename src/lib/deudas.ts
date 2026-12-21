import type { Egreso, MonthData, Prestamo, TarjetaCredito } from '../types';
import { clave, pareceDeuda } from './regla';

/** Desde esta TCEA conviene más abonar a la deuda que ahorrar: ningún ahorro seguro paga tanto. */
const TCEA_CARA = 12;

/** Porcentaje de los ingresos que se recomienda no pasar en cuotas. */
export const CARGA_RECOMENDADA = 30;

export interface Deuda {
  id: string;
  tipo: 'prestamo' | 'tarjeta' | 'cuotas';
  nombre: string;
  /** Capital pendiente. En `cuotas` (gasto sin más datos) es lo que falta pagar sumando sus cuotas. */
  saldo: number;
  saldoUSD: number;
  /** Tasa anual en %, o null si no se conoce. */
  tcea: number | null;
  cuota: number;
  faltan: number;
  /** true si cobra lo suficiente como para que convenga abonarle antes que ahorrar. */
  cara: boolean;
  prestamo?: Prestamo;
  tarjeta?: TarjetaCredito;
  egreso?: Egreso;
}

function cuotaFrancesa(capital: number, tasaMensual: number, cuotas: number): number {
  if (tasaMensual <= 0) return capital / cuotas;
  return (capital * tasaMensual) / (1 - Math.pow(1 + tasaMensual, -cuotas));
}

/**
 * Tasa mensual con la que cuadran el capital, la cuota y las cuotas que faltan (sistema francés, por
 * bisección). Es más fiel que partir de la TCEA, que incluye seguros y comisiones; esa se usa solo si
 * los datos no cuadran.
 */
function tasaMensual(p: Prestamo, faltan: number): number {
  if (p.cuotaMensual * faltan > p.saldoCapital) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (cuotaFrancesa(p.saldoCapital, mid, faltan) > p.cuotaMensual) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  }
  return p.tasaTCEA > 0 ? Math.pow(1 + p.tasaTCEA / 100, 1 / 12) - 1 : 0;
}

/** Cuántas cuotas e intereses faltan pagando `cuota` fija. null si la cuota no alcanza ni para el interés. */
function cronograma(capital: number, tasa: number, cuota: number): { cuotas: number; interes: number } | null {
  if (capital > 0 && cuota <= capital * tasa) return null;
  let saldo = capital;
  let interes = 0;
  let cuotas = 0;
  while (saldo > 0.01 && cuotas < 600) {
    const i = saldo * tasa;
    interes += i;
    saldo = Math.max(saldo + i - cuota, 0);
    cuotas++;
  }
  return { cuotas, interes };
}

export interface EfectoAbono {
  /** Intereses que se dejan de pagar. */
  ahorro: number;
  /** Cuotas (meses) menos. */
  mesesMenos: number;
  cuotasNuevas: number;
  interesNuevo: number;
  capitalNuevo: number;
}

function faltanDe(p: Prestamo): number {
  return Math.max(p.cuotasTotales - p.cuotaActual, 0);
}

/** Qué pasa si se abona `monto` al capital manteniendo la misma cuota (se reduce el plazo). */
export function efectoAbono(p: Prestamo, monto: number): EfectoAbono | null {
  const faltan = faltanDe(p);
  if (p.saldoCapital <= 0 || p.cuotaMensual <= 0 || faltan <= 0 || monto <= 0) return null;
  const tasa = tasaMensual(p, faltan);
  const capitalNuevo = Math.max(p.saldoCapital - monto, 0);
  const antes = cronograma(p.saldoCapital, tasa, p.cuotaMensual);
  const despues = cronograma(capitalNuevo, tasa, p.cuotaMensual);
  if (!antes || !despues) return null;
  return {
    ahorro: antes.interes - despues.interes,
    mesesMenos: antes.cuotas - despues.cuotas,
    cuotasNuevas: despues.cuotas,
    interesNuevo: despues.interes,
    capitalNuevo,
  };
}

/** El préstamo después de un abono a capital, estimado (el banco da el cronograma definitivo). */
export function prestamoTrasAbono(p: Prestamo, monto: number): Prestamo {
  const efecto = efectoAbono(p, monto);
  if (!efecto) return { ...p, saldoCapital: Math.max(p.saldoCapital - monto, 0) };
  return {
    ...p,
    saldoCapital: efecto.capitalNuevo,
    interesPendiente: efecto.interesNuevo,
    cuotasTotales: p.cuotaActual + efecto.cuotasNuevas,
  };
}

function sinEspacios(texto: string): string {
  return clave(texto).replace(/\s/g, '');
}

function esCuotaDe(egreso: Egreso, p: Prestamo): boolean {
  if (egreso.prestamoId) return egreso.prestamoId === p.id;
  const entidad = sinEspacios(p.entidad);
  return entidad.length >= 3 && sinEspacios(egreso.detalle).includes(entidad);
}

/**
 * Todas las deudas que se conocen, primero la que más conviene atacar: préstamos y tarjetas guardados, más
 * los egresos por cuotas del mes que no corresponden a ninguno de ellos.
 */
export function deudasActuales(month: MonthData, prestamos: Prestamo[], tarjetas: TarjetaCredito[]): Deuda[] {
  const deudas: Deuda[] = [];

  for (const p of prestamos) {
    if (p.saldoCapital <= 0) continue;
    const faltan = faltanDe(p);
    const implicita = faltan > 0 ? (Math.pow(1 + tasaMensual(p, faltan), 12) - 1) * 100 : 0;
    const tcea = p.tasaTCEA > 0 ? p.tasaTCEA : implicita > 0.5 ? implicita : null;
    deudas.push({
      id: p.id,
      tipo: 'prestamo',
      nombre: p.entidad,
      saldo: p.saldoCapital,
      saldoUSD: 0,
      tcea,
      cuota: p.cuotaMensual,
      faltan,
      cara: tcea === null || tcea >= TCEA_CARA,
      prestamo: p,
    });
  }

  for (const t of tarjetas) {
    if (t.saldoActual <= 0 && t.saldoActualUSD <= 0) continue;
    deudas.push({
      id: t.id,
      tipo: 'tarjeta',
      nombre: t.nombre,
      saldo: t.saldoActual,
      saldoUSD: t.saldoActualUSD,
      tcea: null,
      cuota: 0,
      faltan: 0,
      cara: t.saldoActual > 0,
      tarjeta: t,
    });
  }

  for (const e of month.egresos) {
    if (e.tipo !== 'FIJO' || typeof e.cuotasTotales !== 'number' || typeof e.cuotaActual !== 'number') continue;
    const faltan = e.cuotasTotales - e.cuotaActual;
    if (e.cuotasTotales <= 1 || faltan <= 0 || prestamos.some((p) => esCuotaDe(e, p))) continue;
    deudas.push({
      id: e.id,
      tipo: 'cuotas',
      nombre: e.detalle,
      saldo: e.monto * faltan,
      saldoUSD: 0,
      tcea: null,
      cuota: e.monto,
      faltan,
      cara: pareceDeuda(e.detalle),
      egreso: e,
    });
  }

  // Las tarjetas suelen cobrar más que cualquier préstamo; después, por tasa (sin dato: una intermedia) y las más cortas.
  const peso = (d: Deuda) => (d.tipo === 'tarjeta' ? 1000 : (d.tcea ?? 25));
  return deudas.sort(
    (a, b) => Number(b.cara) - Number(a.cara) || peso(b) - peso(a) || a.faltan - b.faltan,
  );
}

/** Qué porcentaje de los ingresos del mes se va en cuotas. */
export function cargaDeCuotas(deudas: Deuda[], ingresos: number): number {
  return ingresos > 0 ? (deudas.reduce((s, d) => s + d.cuota, 0) / ingresos) * 100 : 0;
}
