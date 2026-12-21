import { useState } from 'react';
import type { Prestamo } from '../../types';
import type { Deuda } from '../../lib/deudas';
import { Modal } from '../common/Modal';

function Campo({
  etiqueta,
  ayuda,
  ...input
}: { etiqueta: string; ayuda?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{etiqueta}</span>
      <input
        {...input}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      {ayuda && <span className="block text-xs text-slate-500 mt-1">{ayuda}</span>}
    </label>
  );
}

const NUMERO = { type: 'number', min: '0', step: '0.01', inputMode: 'decimal' } as const;

/** Datos de una deuda: préstamo nuevo o guardado, un gasto por cuotas que se completa, o el saldo de una tarjeta. */
export function DeudaForm({
  deuda,
  onGuardarPrestamo,
  onGuardarTarjeta,
  onClose,
}: {
  deuda?: Deuda;
  onGuardarPrestamo: (prestamo: Omit<Prestamo, 'id'> & { id?: string }, egresoId?: string) => void;
  onGuardarTarjeta: (id: string, saldo: number, saldoUSD: number) => void;
  onClose: () => void;
}) {
  const previo = deuda?.prestamo;
  const [nombre, setNombre] = useState(deuda?.nombre ?? '');
  const [saldo, setSaldo] = useState(deuda && deuda.tipo !== 'cuotas' ? String(Math.round(deuda.saldo * 100) / 100) : '');
  const [saldoUSD, setSaldoUSD] = useState(String(deuda?.saldoUSD ?? 0));
  const [cuota, setCuota] = useState(deuda?.cuota ? String(deuda.cuota) : '');
  const [faltan, setFaltan] = useState(deuda?.faltan ? String(deuda.faltan) : '');
  const [tcea, setTcea] = useState(previo?.tasaTCEA ? String(previo.tasaTCEA) : '');

  const n = (texto: string) => parseFloat(texto) || 0;

  function guardar(debe: number, debeUSD: number) {
    if (deuda?.tarjeta) {
      onGuardarTarjeta(deuda.tarjeta.id, debe, debeUSD);
    } else {
      const quedan = debe > 0 ? Math.round(n(faltan)) : 0;
      const pagadas = previo?.cuotaActual ?? (typeof deuda?.egreso?.cuotaActual === 'number' ? deuda.egreso.cuotaActual : 0);
      const sinCambios = previo && previo.saldoCapital === debe && previo.cuotaMensual === n(cuota) && deuda?.faltan === quedan;
      onGuardarPrestamo(
        {
          id: previo?.id,
          entidad: nombre.trim(),
          detalle: previo?.detalle ?? '',
          cuotaMensual: n(cuota),
          cuotasTotales: pagadas + quedan,
          cuotaActual: pagadas,
          saldoCapital: debe,
          // Lo que se pagará en cuotas menos el capital; si no cambió nada, se respeta el dato del banco.
          interesPendiente: sinCambios ? previo.interesPendiente : Math.max(n(cuota) * quedan - debe, 0),
          tasaTCEA: n(tcea),
        },
        deuda?.egreso?.id,
      );
    }
    onClose();
  }

  return (
    <Modal title={deuda ? deuda.nombre : 'Agregar deuda'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar(n(saldo), n(saldoUSD));
        }}
        className="space-y-4"
      >
        {deuda?.tarjeta ? (
          <>
            <Campo
              {...NUMERO}
              etiqueta="Cuánto debes en soles"
              ayuda="Si la pagas completa todos los meses, pon 0."
              value={saldo}
              onChange={(e) => setSaldo(e.target.value)}
            />
            <Campo
              {...NUMERO}
              etiqueta="Cuánto debes en dólares"
              value={saldoUSD}
              onChange={(e) => setSaldoUSD(e.target.value)}
            />
          </>
        ) : (
          <>
            <Campo
              required
              etiqueta="¿A quién le debes?"
              placeholder="Mi Banco"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            <Campo
              {...NUMERO}
              required
              etiqueta="Cuánto debes hoy, sin intereses"
              ayuda="En tu cronograma o app del banco aparece como saldo de capital."
              placeholder="5000"
              value={saldo}
              onChange={(e) => setSaldo(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Campo
                {...NUMERO}
                required
                etiqueta="Cuota del mes"
                placeholder="450"
                value={cuota}
                onChange={(e) => setCuota(e.target.value)}
              />
              <Campo
                {...NUMERO}
                required
                step="1"
                etiqueta="Cuotas que faltan"
                placeholder="14"
                value={faltan}
                onChange={(e) => setFaltan(e.target.value)}
              />
            </div>
            <Campo
              {...NUMERO}
              etiqueta="TCEA (%)"
              ayuda="Es la tasa anual con todo incluido. Si no la sabes, déjala vacía."
              placeholder="35"
              value={tcea}
              onChange={(e) => setTcea(e.target.value)}
            />
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {deuda && deuda.tipo !== 'cuotas' ? (
            <button
              type="button"
              onClick={() => confirm(`¿Ya terminaste de pagar ${deuda.nombre}?`) && guardar(0, 0)}
              className="text-sm font-medium text-slate-600 hover:underline"
            >
              Ya la terminé de pagar
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700"
            >
              Guardar
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
