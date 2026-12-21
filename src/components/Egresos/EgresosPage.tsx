import { useEffect, useMemo, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { Bolsillo, Egreso } from '../../types';
import { formatIsoDate, ordenarPorFecha } from '../../lib/monthUtils';
import { cuotasPorPagar } from '../../lib/calculations';
import { BOLSILLOS, NOMBRE_BOLSILLO, crearClasificador } from '../../lib/regla';
import { PuntoBolsillo } from '../common/SelectorBolsillo';
import { EgresoForm } from './EgresoForm';
import { Pagination } from '../common/Pagination';

const POR_PAGINA = 15;

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

type Filtro = 'TODOS' | Bolsillo;
type FiltroEstado = 'TODOS' | 'PAGADO' | 'NO PAGADO';

export function EgresosPage({ bolsilloInicial }: { bolsilloInicial?: Bolsillo }) {
  const { selectedMonth, state, agregarEgreso, actualizarEgreso, eliminarEgreso, alternarPagado, asignarBolsillo } =
    useFinance();
  const [editando, setEditando] = useState<Egreso | null>(null);
  const [creando, setCreando] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>(bolsilloInicial ?? 'TODOS');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);

  const clasificar = useMemo(() => crearClasificador(state.months), [state.months]);
  const egresos = selectedMonth?.egresos ?? [];
  const visibles = useMemo(() => {
    let filtrados = filtro === 'TODOS' ? egresos : egresos.filter((e) => clasificar(e).bolsillo === filtro);
    if (filtroEstado !== 'TODOS') filtrados = filtrados.filter((e) => e.accion === filtroEstado);
    const termino = busqueda.trim().toLowerCase();
    if (termino) filtrados = filtrados.filter((e) => e.detalle.toLowerCase().includes(termino));
    return ordenarPorFecha(filtrados, (e) => e.fecha);
  }, [egresos, clasificar, filtro, filtroEstado, busqueda]);
  const total = visibles.reduce((s, e) => s + e.monto, 0);
  const detallePrestamoPorId = new Map(state.prestamos.map((p) => [p.id, p.entidad]));
  const detalleTarjetaPorId = new Map(state.tarjetasCredito.map((t) => [t.id, t.nombre]));
  const totalPaginas = Math.max(Math.ceil(visibles.length / POR_PAGINA), 1);
  const paginaSegura = Math.min(pagina, totalPaginas);
  const paginados = visibles.slice((paginaSegura - 1) * POR_PAGINA, paginaSegura * POR_PAGINA);
  const hayFiltrosActivos = filtro !== 'TODOS' || filtroEstado !== 'TODOS' || busqueda !== '';

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filtro, filtroEstado, selectedMonth?.key]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg font-semibold text-slate-800">Egresos</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por detalle…"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
            {(['TODOS', ...BOLSILLOS] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  filtro === f ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f === 'TODOS' ? 'Todos' : NOMBRE_BOLSILLO[f]}
              </button>
            ))}
          </div>
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
            {(['TODOS', 'PAGADO', 'NO PAGADO'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFiltroEstado(f)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  filtroEstado === f ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f === 'TODOS' ? 'Todos' : f === 'PAGADO' ? 'Pagados' : 'Por pagar'}
              </button>
            ))}
          </div>
          <button
            onClick={() => setCreando(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 whitespace-nowrap"
          >
            + Agregar egreso
          </button>
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">
          {hayFiltrosActivos
            ? 'Ningún egreso coincide con la búsqueda/filtro.'
            : 'No hay egresos registrados en este filtro.'}
        </p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Detalle</th>
                <th className="text-right px-4 py-3 font-medium">Monto</th>
                <th className="text-left px-4 py-3 font-medium">Fecha</th>
                <th className="text-left px-4 py-3 font-medium">Para</th>
                <th className="text-center px-4 py-3 font-medium">Se repite</th>
                <th className="text-center px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginados.map((e) => {
                const porPagar = cuotasPorPagar(e.cuotasTotales, e.cuotaActual);
                return (
                  <tr key={e.id} className={`hover:bg-slate-50 ${e.finalizado ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {e.detalle}
                      {e.finalizado && (
                        <span className="ml-2 text-xs font-normal text-slate-400">(finalizado)</span>
                      )}
                      {e.tarjetaId && detalleTarjetaPorId.has(e.tarjetaId) && (
                        <div className="text-xs font-normal text-slate-400">
                          💳 Se carga a: {detalleTarjetaPorId.get(e.tarjetaId)}
                        </div>
                      )}
                      {e.prestamoId && detallePrestamoPorId.has(e.prestamoId) && (
                        <div className="text-xs font-normal text-purple-500">
                          🏦 Cuota de: {detallePrestamoPorId.get(e.prestamoId)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-600 font-semibold whitespace-nowrap">
                      {formatMonto(e.monto)}
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatIsoDate(e.fecha)}</td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1.5">
                        <PuntoBolsillo bolsillo={clasificar(e).bolsillo} />
                        <select
                          aria-label={`Para qué es ${e.detalle}`}
                          value={clasificar(e).bolsillo}
                          onChange={(ev) => asignarBolsillo(e.id, ev.target.value as Bolsillo)}
                          className="bg-transparent text-sm text-slate-700 cursor-pointer rounded focus:outline-none focus:ring-2 focus:ring-brand-500"
                        >
                          {BOLSILLOS.map((b) => (
                            <option key={b} value={b}>
                              {NOMBRE_BOLSILLO[b]}
                            </option>
                          ))}
                        </select>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600 whitespace-nowrap">
                      {e.tipo === 'NO FIJO'
                        ? 'No'
                        : e.cuotasTotales === 'siempre'
                          ? 'Todos los meses'
                          : `Cuota ${e.cuotaActual} de ${e.cuotasTotales} (faltan ${porPagar})`}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => alternarPagado(e.id)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition whitespace-nowrap ${
                          e.accion === 'PAGADO'
                            ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                            : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                        }`}
                        title="Un clic para alternar Pagado / No Pagado"
                      >
                        {e.accion}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setEditando(e)}
                        className="text-brand-600 hover:underline text-xs font-medium mr-3"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => confirm(`¿Eliminar "${e.detalle}"?`) && eliminarEgreso(e.id)}
                        className="text-rose-600 hover:underline text-xs font-medium"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right text-rose-700">{formatMonto(total)}</td>
                <td colSpan={5} />
              </tr>
            </tfoot>
          </table>
          <Pagination pagina={paginaSegura} totalPaginas={totalPaginas} onChange={setPagina} />
        </div>
      )}

      {creando && <EgresoForm onSubmit={(input) => agregarEgreso(input)} onClose={() => setCreando(false)} />}
      {editando && (
        <EgresoForm
          initial={editando}
          onSubmit={(input) => actualizarEgreso(editando.id, input)}
          onClose={() => setEditando(null)}
        />
      )}
    </div>
  );
}
