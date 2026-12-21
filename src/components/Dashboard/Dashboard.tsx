import { useMemo, useState } from 'react';
import type { Bolsillo, NewEgresoInput } from '../../types';
import type { Navegar } from '../../App';
import { useFinance } from '../../context/FinanceContext';
import { dashboardTotals } from '../../lib/calculations';
import { currentMonthKey, monthLabel, nextMonthKey, todayIso } from '../../lib/monthUtils';
import type { AccionPaso, Paso } from '../../lib/regla';
import { crearClasificador, ideasDeGasto, pasosDelMes, planDelMes, soles } from '../../lib/regla';
import type { Deuda } from '../../lib/deudas';
import { deudasActuales } from '../../lib/deudas';
import type { FilaSobrante } from '../../lib/sobrante';
import { nombreAbono, planSobrante } from '../../lib/sobrante';
import { DeudaForm } from './DeudaForm';
import { Deudas } from './Deudas';
import { Sobrante } from './Sobrante';
import { PuedesGastar } from './PuedesGastar';
import { BolsillosDelMes } from './BolsillosDelMes';
import { EnQueGastar } from './EnQueGastar';
import { QueHacer } from './QueHacer';
import { PorClasificar } from './PorClasificar';

function SaldoInicialEditor() {
  const { selectedMonth, actualizarSaldoInicial } = useFinance();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState('');
  const saldoInicial = selectedMonth?.saldoInicial ?? 0;

  function empezarEdicion() {
    setValor(saldoInicial.toString());
    setEditando(true);
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    actualizarSaldoInicial(parseFloat(valor) || 0);
    setEditando(false);
  }

  if (editando) {
    return (
      <form onSubmit={guardar} className="flex items-center gap-2 text-sm">
        <label className="text-slate-500">Empezaste el mes con:</label>
        <input
          autoFocus
          type="number"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          className="w-32 rounded-lg border border-slate-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <button
          type="submit"
          className="px-3 py-1 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700"
        >
          Guardar
        </button>
        <button
          type="button"
          onClick={() => setEditando(false)}
          className="px-3 py-1 rounded-lg text-slate-500 text-xs hover:bg-slate-100"
        >
          Cancelar
        </button>
      </form>
    );
  }

  return (
    <button onClick={empezarEdicion} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
      <span>Empezaste el mes con</span>
      <span className="font-semibold text-slate-700">{soles(saldoInicial)}</span>
      <span className="text-xs underline">Editar</span>
    </button>
  );
}

/** Un gasto de una sola vez, ya pagado hoy. */
function gastoDeHoy(detalle: string, monto: number, bolsillo: Bolsillo): NewEgresoInput {
  return {
    detalle,
    monto,
    fecha: todayIso(),
    tipo: 'NO FIJO',
    cuotasTotales: 1,
    cuotaActual: 0,
    accion: 'PAGADO',
    ingresoId: null,
    tarjetaId: null,
    prestamoId: null,
    bolsillo,
  };
}

interface Aviso {
  texto: string;
  deshacer?: () => void;
}

/** "Diciembre" a partir de la clave del mes, en minúsculas y sin el año, para usarlo dentro de una frase. */
function nombreDeMes(key: string): string {
  return monthLabel(key).split(' ')[0].toLowerCase();
}

export function Dashboard({ onNavegar }: { onNavegar: Navegar }) {
  const {
    state,
    monthKeys,
    selectedMonth,
    selectedMonthKey,
    crearMesSiguiente,
    agregarEgreso,
    eliminarEgreso,
    guardarPrestamo,
    actualizarSaldoTarjeta,
    registrarAbono,
    alternarPagado,
    alternarCobrado,
    asignarBolsillo,
  } = useFinance();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [editandoDeuda, setEditandoDeuda] = useState<Deuda | 'nueva' | null>(null);

  const mes = useMemo(
    () =>
      selectedMonth ?? {
        key: selectedMonthKey,
        saldoInicial: 0,
        ingresos: [],
        egresos: [],
        presupuesto: { montoTotal: 0, categorias: [] },
      },
    [selectedMonth, selectedMonthKey],
  );
  const clasificar = useMemo(() => crearClasificador(state.months), [state.months]);
  const plan = useMemo(() => planDelMes(mes, clasificar), [mes, clasificar]);
  const pasos = useMemo(() => pasosDelMes(mes, plan, clasificar), [mes, plan, clasificar]);
  const ideas = useMemo(() => ideasDeGasto(state.months, plan, clasificar), [state.months, plan, clasificar]);
  const dudosos = useMemo(() => mes.egresos.filter((e) => !clasificar(e).seguro), [mes, clasificar]);
  const totales = dashboardTotals(mes);
  const deudas = useMemo(
    () => deudasActuales(mes, state.prestamos, state.tarjetasCredito),
    [mes, state.prestamos, state.tarjetasCredito],
  );
  const sobrante = useMemo(
    () => planSobrante(state.months, mes, plan, deudas, clasificar),
    [state.months, mes, plan, deudas, clasificar],
  );

  const ultimoMes = monthKeys[monthKeys.length - 1];
  const faltaAbrirMes = Boolean(ultimoMes) && ultimoMes < currentMonthKey();
  const hayIngresos = plan.ingresos > 0;

  function anotarInversion(monto: number) {
    const id = agregarEgreso(gastoDeHoy('Inversión del mes', Math.round(monto * 100) / 100, 'inversion'));
    setAviso({
      texto: `Listo, anoté ${soles(monto)} para ahorrar o invertir en tus egresos.`,
      deshacer: () => eliminarEgreso(id),
    });
  }

  function alUsarSobrante(fila: FilaSobrante) {
    if (fila.tipo === 'ahorro') anotarInversion(fila.monto);
    if (fila.tipo === 'deuda' && fila.deuda) {
      const { deuda, monto } = fila;
      const deshacer = registrarAbono(gastoDeHoy(nombreAbono(deuda), monto, 'fijo'), {
        prestamoId: deuda.prestamo?.id,
        tarjetaId: deuda.tarjeta?.id,
      });
      setAviso({
        texto: `Listo, anoté tu abono de ${soles(monto)} a ${deuda.nombre}. Cuando te den el nuevo saldo, actualízalo.`,
        deshacer,
      });
    }
  }

  function alAccionar(paso: Paso, accion: AccionPaso) {
    switch (accion.tipo) {
      case 'cobrar':
        alternarCobrado(accion.id);
        setAviso({ texto: 'Listo, lo marqué como cobrado.', deshacer: () => alternarCobrado(accion.id) });
        break;
      case 'pagar':
        alternarPagado(accion.id);
        setAviso({ texto: `Listo, pagado: ${paso.titulo.replace(/^Paga /, '')}.`, deshacer: () => alternarPagado(accion.id) });
        break;
      case 'invertir':
        anotarInversion(accion.monto);
        break;
      case 'ver':
        onNavegar('egresos', accion.bolsillo);
        break;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold text-slate-800">{monthLabel(selectedMonthKey)}</h2>
        <SaldoInicialEditor />
      </div>

      {faltaAbrirMes && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
          <p className="text-sm text-slate-700">
            Todavía no abres {nombreDeMes(nextMonthKey(ultimoMes))}. Copio tus ingresos y gastos que se repiten, y tu
            saldo de {nombreDeMes(ultimoMes)}.
          </p>
          <button
            onClick={crearMesSiguiente}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700"
          >
            Abrir {nombreDeMes(nextMonthKey(ultimoMes))}
          </button>
        </div>
      )}

      {aviso && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          <span>{aviso.texto}</span>
          <span className="flex items-center gap-4 shrink-0">
            {aviso.deshacer && (
              <button
                onClick={() => {
                  aviso.deshacer?.();
                  setAviso(null);
                }}
                className="font-semibold underline underline-offset-2"
              >
                Deshacer
              </button>
            )}
            <button onClick={() => setAviso(null)} aria-label="Cerrar aviso">
              ✕
            </button>
          </span>
        </div>
      )}

      <PuedesGastar plan={plan} nombreMes={nombreDeMes(selectedMonthKey)} onRegistrarIngreso={() => onNavegar('ingresos')} />

      {hayIngresos && <BolsillosDelMes plan={plan} onVer={(b) => onNavegar('egresos', b)} />}

      {hayIngresos && plan.momento === 'actual' && (
        <div className={`grid gap-4 items-start ${sobrante ? 'lg:grid-cols-2' : ''}`}>
          {sobrante && <Sobrante plan={plan} sobrante={sobrante} onHecho={alUsarSobrante} />}
          <Deudas
            deudas={deudas}
            ingresos={plan.ingresos}
            abonoSugerido={sobrante?.filas.find((f) => f.tipo === 'deuda' && !f.hecho)?.monto ?? 0}
            onEditar={setEditandoDeuda}
            onAgregar={() => setEditandoDeuda('nueva')}
          />
        </div>
      )}

      <div className={`grid gap-4 items-start ${hayIngresos && plan.momento === 'actual' ? 'lg:grid-cols-2' : ''}`}>
        {hayIngresos && plan.momento === 'actual' && (
          <EnQueGastar
            plan={plan}
            ideas={ideas}
            clasificar={clasificar}
            onRegistrar={({ detalle, monto, bolsillo }) => {
              const id = agregarEgreso(gastoDeHoy(detalle, monto, bolsillo));
              setAviso({
                texto: `Listo, anoté ${detalle} por ${soles(monto)} en tus egresos.`,
                deshacer: () => eliminarEgreso(id),
              });
            }}
          />
        )}
        <QueHacer pasos={pasos} onAccion={alAccionar} />
      </div>

      <PorClasificar egresos={dudosos} onElegir={asignarBolsillo} />

      {(mes.ingresos.length > 0 || mes.egresos.length > 0) && (
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { texto: 'Ya cobraste', valor: totales.montoCobrado },
            { texto: 'Te falta cobrar', valor: totales.montoPorCobrar },
            { texto: 'Ya pagaste', valor: totales.montoPagado },
            { texto: 'Te falta pagar', valor: totales.montoPendiente },
          ].map((d) => (
            <div key={d.texto} className="bg-white rounded-xl border border-slate-200 px-4 py-3">
              <dt className="text-sm text-slate-500">{d.texto}</dt>
              <dd className="text-lg font-semibold text-slate-800">{soles(d.valor)}</dd>
            </div>
          ))}
        </dl>
      )}

      {editandoDeuda && (
        <DeudaForm
          deuda={editandoDeuda === 'nueva' ? undefined : editandoDeuda}
          onGuardarPrestamo={guardarPrestamo}
          onGuardarTarjeta={actualizarSaldoTarjeta}
          onClose={() => setEditandoDeuda(null)}
        />
      )}
    </div>
  );
}
