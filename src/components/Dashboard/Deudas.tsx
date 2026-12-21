import { useState } from 'react';
import type { Deuda } from '../../lib/deudas';
import { CARGA_RECOMENDADA, cargaDeCuotas, efectoAbono } from '../../lib/deudas';
import { soles } from '../../lib/regla';

/** Desde esta tasa vale la pena preguntar por una compra de deuda. */
const TCEA_ALTA = 30;

function resumen(d: Deuda): string {
  const partes: string[] = [];
  if (d.saldo > 0) partes.push(`${d.tipo === 'cuotas' ? 'Falta pagar' : 'Debes'} ${soles(d.saldo)}`);
  if (d.saldoUSD > 0) partes.push(`${d.saldo > 0 ? '' : 'Debes '}US$ ${d.saldoUSD.toLocaleString('es-PE')}`);
  if (d.tcea !== null) partes.push(`${Math.round(d.tcea)}% al año`);
  if (d.cuota > 0) partes.push(`${soles(d.cuota)} al mes`);
  if (d.faltan > 0) partes.push(d.faltan === 1 ? 'falta 1 cuota' : `faltan ${d.faltan} cuotas`);
  return partes.join(' · ');
}

function SimuladorAbono({ deuda, sugerido }: { deuda: Deuda; sugerido: number }) {
  const [monto, setMonto] = useState('');
  const valor = monto === '' ? sugerido : parseFloat(monto) || 0;
  const efecto = deuda.prestamo ? efectoAbono(deuda.prestamo, valor) : null;
  return (
    <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
      <label className="flex flex-wrap items-center gap-2">
        Si abonas S/
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder={String(sugerido)}
          className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </label>
      <p className="mt-1 font-medium text-slate-800">
        {!efecto
          ? 'Escribe un monto para ver cuánto ahorras.'
          : efecto.capitalNuevo <= 0
            ? `La terminas y te ahorras unos ${soles(Math.round(efecto.ahorro))} de intereses.`
            : `Te ahorras unos ${soles(Math.round(efecto.ahorro))} de intereses${
                efecto.mesesMenos > 0
                  ? ` y terminas ${efecto.mesesMenos} ${efecto.mesesMenos === 1 ? 'mes' : 'meses'} antes`
                  : ''
              }.`}
      </p>
    </div>
  );
}

/** Las deudas en el orden en que conviene pagarlas, y cómo hacer que cuesten menos. */
export function Deudas({
  deudas,
  ingresos,
  abonoSugerido,
  onEditar,
  onAgregar,
}: {
  deudas: Deuda[];
  ingresos: number;
  abonoSugerido: number;
  onEditar: (deuda: Deuda) => void;
  onAgregar: () => void;
}) {
  const carga = Math.round(cargaDeCuotas(deudas, ingresos));
  const primera = deudas.find((d) => d.cara);
  const masAlta = deudas.reduce((max, d) => Math.max(max, d.tcea ?? 0), 0);

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-800">Cómo mejorar tu deuda</h3>
        <button onClick={onAgregar} className="text-sm font-medium text-brand-600 hover:underline whitespace-nowrap">
          + Agregar deuda
        </button>
      </div>

      {deudas.length === 0 ? (
        <p className="text-sm text-slate-500">
          No tienes deudas anotadas. Si tienes un préstamo, agrégalo y te digo cómo pagarlo más rápido y con menos
          intereses.
        </p>
      ) : (
        <>
          {carga > 0 && (
            <p className={`text-sm ${carga > CARGA_RECOMENDADA ? 'text-rose-700 font-medium' : 'text-slate-500'}`}>
              {carga > CARGA_RECOMENDADA && <span aria-hidden>⚠ </span>}
              Tus cuotas se llevan el {carga}% de tus ingresos.{' '}
              {carga > CARGA_RECOMENDADA
                ? `Lo recomendable es no pasar del ${CARGA_RECOMENDADA}%: evita deudas nuevas.`
                : `Está bien: lo recomendable es no pasar del ${CARGA_RECOMENDADA}%.`}
            </p>
          )}
          <ul className="mt-2 divide-y divide-slate-100">
            {deudas.map((d) => (
              <li key={d.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-800">
                      {d.nombre}
                      {d === primera && deudas.length > 1 && (
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-medium text-white">
                          Abona aquí primero
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-slate-500">{resumen(d)}</div>
                    {d.tipo === 'cuotas' && (
                      <div className="text-sm text-slate-500">
                        Dime cuánto debes y la tasa, y calculo cuánto te ahorras si abonas.
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => onEditar(d)}
                    className="text-sm font-medium text-brand-600 hover:underline whitespace-nowrap"
                  >
                    {d.tipo === 'cuotas' ? 'Completar' : 'Actualizar'}
                  </button>
                </div>
                {d === primera && d.prestamo && (
                  <SimuladorAbono key={abonoSugerido} deuda={d} sugerido={abonoSugerido || Math.round(d.cuota)} />
                )}
              </li>
            ))}
          </ul>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>
              Al abonar, pide un <strong>pago anticipado con reducción de plazo</strong>. Un “adelanto de cuotas” no te
              baja los intereses.
            </li>
            {masAlta >= TCEA_ALTA && (
              <li>
                Con {Math.round(masAlta)}% al año, pregunta en otro banco o caja por una <strong>compra de deuda</strong>{' '}
                con una tasa menor.
              </li>
            )}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Son estimados. El monto exacto te lo da tu banco.</p>
        </>
      )}
    </section>
  );
}
