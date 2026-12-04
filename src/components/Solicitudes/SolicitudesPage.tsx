import { useState } from 'react';
import { DATOS_EMPRESA_VACIOS, useFinance } from '../../context/FinanceContext';
import { formatIsoDate, todayIso } from '../../lib/monthUtils';
import { estiloSolicitudPredeterminado } from '../../lib/solicitudPago';
import type { EstiloSolicitud, NewSolicitudPagoInput, SolicitudPago } from '../../types';
import { SolicitudPagoForm } from './SolicitudPagoForm';
import { SolicitudPagoVista } from './SolicitudPagoVista';
import type { DatosBancarios } from '../Proformas/DatosBancariosRapidos';

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

type Formulario = {
  titulo: string;
  initial?: Partial<NewSolicitudPagoInput>;
  editandoId?: string;
};

/** Hooks y acciones que comparten esta página y "Solicitar pago" desde una proforma. */
export function useSolicitudesPago() {
  const { state, agregarSolicitudPago, actualizarSolicitudPago, actualizarEmpresa } = useFinance();
  const { empresas, proformas, solicitudesPago, plantillasDocumento } = state;

  function estiloDe(empresaId: string): EstiloSolicitud {
    return estiloSolicitudPredeterminado(empresaId, empresas, proformas, solicitudesPago, plantillasDocumento);
  }

  function guardarEstilo(empresaId: string, estilo: EstiloSolicitud) {
    actualizarEmpresa(empresaId, { estiloSolicitud: estilo });
  }

  /** Cuenta para pagos cargada desde la solicitud: queda en la empresa. */
  function guardarBanco(empresaId: string, datos: DatosBancarios) {
    actualizarEmpresa(empresaId, datos);
  }

  function empresaDe(s: Pick<SolicitudPago, 'empresaId'>) {
    return empresas.find((e) => e.id === s.empresaId) ?? empresas[0] ?? DATOS_EMPRESA_VACIOS;
  }

  /** Guarda (nueva o editada) y devuelve la solicitud guardada, para mostrarla. */
  function guardar(input: NewSolicitudPagoInput, editandoId?: string): SolicitudPago {
    if (editandoId) {
      actualizarSolicitudPago(editandoId, input);
      return { ...input, id: editandoId };
    }
    return { ...input, id: agregarSolicitudPago(input) };
  }

  return { estiloDe, guardarEstilo, guardarBanco, empresaDe, guardar };
}

/**
 * Solicitudes de pago: la carta con que presentas los entregables de un
 * servicio y pides su pago, una por cada trabajo, con el membrete, la
 * numeración y la firma de la empresa que cobra.
 */
export function SolicitudesPage() {
  const { state, eliminarSolicitudPago, alternarSolicitudPagada } = useFinance();
  const { empresas, clientes, proformas, solicitudesPago, plantillasDocumento } = state;
  const { estiloDe, guardarEstilo, guardarBanco, empresaDe, guardar } = useSolicitudesPago();
  const [filtroEmpresa, setFiltroEmpresa] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [viendo, setViendo] = useState<SolicitudPago | null>(null);

  const ordenadas = [...solicitudesPago].sort(
    (a, b) => b.fecha.localeCompare(a.fecha) || b.numero.localeCompare(a.numero),
  );
  const visibles = filtroEmpresa ? ordenadas.filter((s) => s.empresaId === filtroEmpresa) : ordenadas;
  const pendientes = visibles.filter((s) => !s.pagada);
  const porCobrar = pendientes.reduce((t, s) => t + s.monto, 0);
  const empresaParaNueva = filtroEmpresa ?? solicitudesPago[solicitudesPago.length - 1]?.empresaId;

  function editar(s: SolicitudPago) {
    setFormulario({ titulo: `Editar carta N° ${s.numero}`, initial: s, editandoId: s.id });
    setViendo(null);
  }

  function duplicar(s: SolicitudPago) {
    const { id: _id, numero: _numero, ...resto } = s;
    setFormulario({ titulo: `Nueva solicitud (copia de ${s.numero})`, initial: { ...resto, fecha: todayIso(), pagada: false } });
    setViendo(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Solicitudes de pago</h2>
          <p className="text-sm text-slate-500 mt-1">
            La carta para cobrar un servicio entregado: con el membrete, la numeración y la firma de cada empresa, el
            monto en letras y los documentos adjuntos.
          </p>
        </div>
        <button
          onClick={() => setFormulario({ titulo: 'Nueva solicitud de pago' })}
          disabled={empresas.length === 0}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 whitespace-nowrap disabled:opacity-50"
        >
          + Nueva solicitud
        </button>
      </div>

      {empresas.length === 0 && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          Primero registra tu persona/empresa en Proformas → "Mis empresas": sus datos forman el membrete y la firma.
        </p>
      )}

      {empresas.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {[{ id: null, nombre: 'Todas' }, ...empresas].map((e) => {
            const cantidad = e.id ? solicitudesPago.filter((s) => s.empresaId === e.id).length : solicitudesPago.length;
            const activo = filtroEmpresa === e.id;
            return (
              <button
                key={e.id ?? 'todas'}
                onClick={() => setFiltroEmpresa(e.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  activo ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {e.nombre || 'Sin nombre'} <span className={activo ? 'text-white/70' : 'text-slate-400'}>{cantidad}</span>
              </button>
            );
          })}
        </div>
      )}

      {porCobrar > 0 && (
        <p className="text-sm text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
          Por cobrar: <b>{formatMonto(porCobrar)}</b> en {pendientes.length} solicitud{pendientes.length === 1 ? '' : 'es'}{' '}
          pendiente{pendientes.length === 1 ? '' : 's'}. Márcalas como pagadas cuando te depositen.
        </p>
      )}

      {visibles.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 p-8 text-center space-y-2">
          <p className="text-sm text-slate-600">Todavía no hiciste ninguna solicitud de pago.</p>
          <p className="text-xs text-slate-400">
            Con "+ Nueva solicitud" eliges la proforma (o escribes el servicio y el monto), la orden de servicio y el
            expediente SIAF; el resto de la carta se arma solo. También puedes crearla desde una proforma con "Solicitar
            pago".
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Carta N.°</th>
                {empresas.length > 1 && !filtroEmpresa && <th className="text-left px-4 py-3 font-medium">Empresa</th>}
                <th className="text-left px-4 py-3 font-medium">Cliente / servicio</th>
                <th className="text-left px-4 py-3 font-medium">Fecha</th>
                <th className="text-right px-4 py-3 font-medium">Monto</th>
                <th className="text-center px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibles.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">{s.numero}</td>
                  {empresas.length > 1 && !filtroEmpresa && (
                    <td className="px-4 py-3 text-slate-500">{empresaDe(s).nombre || '—'}</td>
                  )}
                  <td className="px-4 py-3 max-w-xs">
                    <div className="text-slate-700">{s.clienteNombre || '—'}</div>
                    <div className="text-xs text-slate-400 truncate" title={s.servicio}>
                      {s.servicio}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatIsoDate(s.fecha)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                    {formatMonto(s.monto)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => alternarSolicitudPagada(s.id)}
                      title={s.pagada ? 'Marcar como pendiente' : 'Marcar como pagada'}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                        s.pagada ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {s.pagada ? '✓ Pagada' : 'Pendiente'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => setViendo(s)} className="text-brand-600 hover:underline text-xs font-medium mr-3">
                      Ver / PDF
                    </button>
                    <button onClick={() => editar(s)} className="text-brand-600 hover:underline text-xs font-medium mr-3">
                      Editar
                    </button>
                    <button onClick={() => duplicar(s)} className="text-brand-600 hover:underline text-xs font-medium mr-3">
                      Duplicar
                    </button>
                    <button
                      onClick={() => confirm(`¿Eliminar la carta N° ${s.numero}?`) && eliminarSolicitudPago(s.id)}
                      className="text-rose-600 hover:underline text-xs font-medium"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formulario && (
        <SolicitudPagoForm
          titulo={formulario.titulo}
          initial={formulario.initial}
          editando={!!formulario.editandoId}
          empresaInicial={empresaParaNueva}
          empresas={empresas}
          clientes={clientes}
          proformas={proformas}
          solicitudes={solicitudesPago}
          plantillas={plantillasDocumento}
          estiloDe={estiloDe}
          onGuardarEstilo={guardarEstilo}
          onGuardarBanco={guardarBanco}
          onSubmit={(input) => setViendo(guardar(input, formulario.editandoId))}
          onClose={() => setFormulario(null)}
        />
      )}

      {viendo && (
        <SolicitudPagoVista
          solicitud={viendo}
          empresa={empresaDe(viendo)}
          plantillas={plantillasDocumento}
          onClose={() => setViendo(null)}
          acciones={
            <>
              <button
                onClick={() => duplicar(viendo)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-white text-slate-700 hover:bg-slate-100"
              >
                Duplicar
              </button>
              <button
                onClick={() => editar(viendo)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-white text-slate-700 hover:bg-slate-100"
              >
                Editar
              </button>
            </>
          }
        />
      )}
    </div>
  );
}
