import { useMemo, useState } from 'react';
import type { Bolsillo, Egreso, NewEgresoInput } from '../../types';
import { Modal } from '../common/Modal';
import { SelectorBolsillo } from '../common/SelectorBolsillo';
import { useFinance } from '../../context/FinanceContext';
import type { PlanMes, Repeticion } from '../../lib/regla';
import { NOMBRE_BOLSILLO, crearClasificador, planDelMes, soles, sugerirRepeticion } from '../../lib/regla';
import { todayIso } from '../../lib/monthUtils';

const REPETICIONES: Array<{ id: Repeticion; label: string }> = [
  { id: 'no', label: 'Solo este mes' },
  { id: 'siempre', label: 'Todos los meses' },
  { id: 'cuotas', label: 'Por cuotas' },
];

function repeticionDe(egreso: Egreso): Repeticion {
  if (egreso.tipo === 'NO FIJO') return 'no';
  return egreso.cuotasTotales === 'siempre' ? 'siempre' : 'cuotas';
}

/** Cómo queda el bolsillo si se guarda este gasto. `plan` no incluye el gasto que se está editando. */
function efecto(plan: PlanMes, bolsillo: Bolsillo, monto: number): { texto: string; alerta: boolean } | null {
  if (monto <= 0 || plan.ingresos <= 0) return null;
  const b = plan.bolsillos[bolsillo];
  if (bolsillo === 'inversion') {
    return { texto: `Llevarías ${soles(b.usado + monto)} de tu meta de ${soles(b.limite)} para invertir.`, alerta: false };
  }
  const queda = (bolsillo === 'gusto' ? plan.topeGustos : b.limite) - b.usado - monto;
  const nombre = NOMBRE_BOLSILLO[bolsillo].toLowerCase();
  return queda >= 0
    ? { texto: `Te quedarían ${soles(queda)} para ${nombre} este mes.`, alerta: false }
    : { texto: `Con este gasto te pasas ${soles(-queda)} de tus ${nombre} del mes.`, alerta: true };
}

export function EgresoForm({
  initial,
  onSubmit,
  onClose,
}: {
  initial?: Egreso;
  onSubmit: (input: NewEgresoInput) => void;
  onClose: () => void;
}) {
  const [detalle, setDetalle] = useState(initial?.detalle ?? '');
  const [monto, setMonto] = useState(initial?.monto?.toString() ?? '');
  const [fecha, setFecha] = useState(initial?.fecha ?? todayIso());
  // null: todavía no lo tocó el usuario y se usa lo que se deduce del nombre del gasto.
  const [repiteElegido, setRepiteElegido] = useState<Repeticion | null>(initial ? repeticionDe(initial) : null);
  const [bolsilloElegido, setBolsilloElegido] = useState<Bolsillo | null>(initial?.bolsillo ?? null);
  const [cuotasTotales, setCuotasTotales] = useState(
    initial && typeof initial.cuotasTotales === 'number' ? initial.cuotasTotales.toString() : '1',
  );
  const [cuotaActual, setCuotaActual] = useState(
    initial && typeof initial.cuotaActual === 'number' ? initial.cuotaActual.toString() : '0',
  );
  const [accion, setAccion] = useState(initial?.accion ?? 'NO PAGADO');
  const { selectedMonth, state } = useFinance();

  const repite = repiteElegido ?? sugerirRepeticion(detalle);
  const tipo = repite === 'no' ? 'NO FIJO' : 'FIJO';
  const clasificar = useMemo(() => crearClasificador(state.months), [state.months]);
  const sugerencia = clasificar({ detalle, tipo, prestamoId: initial?.prestamoId });
  const bolsillo = bolsilloElegido ?? sugerencia.bolsillo;
  const hayNombre = detalle.trim() !== '';
  const plan = useMemo(
    () => (selectedMonth ? planDelMes(selectedMonth, clasificar, initial?.id) : null),
    [selectedMonth, clasificar, initial?.id],
  );
  const aviso = plan && efecto(plan, bolsillo, parseFloat(monto) || 0);

  /** Un gasto de este mes no lleva cuotas; al editar uno que ya las tenía sin cambiar su tipo, se respetan. */
  function cuotas(): Pick<NewEgresoInput, 'cuotasTotales' | 'cuotaActual'> {
    if (repite === 'siempre') return { cuotasTotales: 'siempre', cuotaActual: 'siempre' };
    if (repite === 'cuotas') {
      return { cuotasTotales: parseInt(cuotasTotales, 10) || 1, cuotaActual: parseInt(cuotaActual, 10) || 0 };
    }
    return initial?.tipo === 'NO FIJO'
      ? { cuotasTotales: initial.cuotasTotales, cuotaActual: initial.cuotaActual }
      : { cuotasTotales: 1, cuotaActual: 0 };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit({
      detalle: detalle.trim(),
      monto: parseFloat(monto) || 0,
      fecha,
      tipo,
      ...cuotas(),
      accion,
      ingresoId: initial?.ingresoId ?? null,
      tarjetaId: initial?.tarjetaId ?? null,
      prestamoId: initial?.prestamoId ?? null,
      bolsillo: bolsilloElegido,
    });
    onClose();
  }

  return (
    <Modal title={initial ? 'Editar egreso' : 'Nuevo egreso'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Detalle</label>
          <input
            required
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder="Pago Mi Banco"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Monto</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="664"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha</label>
            <input
              required
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-slate-700 mb-1">¿Para qué es?</div>
          <SelectorBolsillo valor={hayNombre || bolsilloElegido ? bolsillo : null} onChange={setBolsilloElegido} />
          {!bolsilloElegido && (
            <p className="text-sm text-slate-500 mt-1.5">
              {hayNombre && !sugerencia.seguro
                ? 'No reconozco este gasto: elige para qué es y lo recordaré.'
                : 'Lo elijo solo según el nombre. Cámbialo si no es así.'}
            </p>
          )}
          {hayNombre && aviso && (
            <p className={`text-sm mt-1.5 ${aviso.alerta ? 'text-rose-700 font-medium' : 'text-slate-600'}`}>
              {aviso.texto}
            </p>
          )}
        </div>

        <div>
          <div className="text-sm font-medium text-slate-700 mb-1">¿Se repite?</div>
          <div className="flex gap-2 mb-2">
            {REPETICIONES.map((r) => (
              <button
                type="button"
                key={r.id}
                aria-pressed={repite === r.id}
                onClick={() => setRepiteElegido(r.id)}
                className={`flex-1 px-2 py-2 rounded-lg text-sm font-medium border transition ${
                  repite === r.id
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {repite === 'cuotas' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Cuotas totales</label>
                <input
                  type="number"
                  min="1"
                  value={cuotasTotales}
                  onChange={(e) => setCuotasTotales(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Cuota actual</label>
                <input
                  type="number"
                  min="0"
                  value={cuotaActual}
                  onChange={(e) => setCuotaActual(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
          <div className="flex gap-2">
            {(['NO PAGADO', 'PAGADO'] as const).map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => setAccion(a)}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition ${
                  accion === a
                    ? a === 'PAGADO'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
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
      </form>
    </Modal>
  );
}
