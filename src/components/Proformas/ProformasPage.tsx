import { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { siguienteNumeroProforma, totalProforma } from '../../lib/calculations';
import { formatIsoDate, monthKeyOfIso, monthLabel, todayIso } from '../../lib/monthUtils';
import { newId } from '../../lib/id';
import { cartaSugerida, estiloPredeterminado, textosPara } from '../../lib/proformaDiseno';
import { solicitudDesdeProforma } from '../../lib/solicitudPago';
import type { DatosCarta, DatosEmpresa, EstiloProforma, NewSolicitudPagoInput, Proforma, SolicitudPago } from '../../types';
import { DATOS_EMPRESA_VACIOS } from '../../context/FinanceContext';
import { EmpresasModal } from './EmpresasModal';
import type { DatosBancarios } from './DatosBancariosRapidos';
import { ProformaForm } from './ProformaForm';
import { ProformaPreview } from './ProformaPreview';
import { SolicitudPagoForm } from '../Solicitudes/SolicitudPagoForm';
import { SolicitudPagoVista } from '../Solicitudes/SolicitudPagoVista';
import { useSolicitudesPago } from '../Solicitudes/SolicitudesPage';

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

export function ProformasPage() {
  const {
    state,
    agregarProforma,
    actualizarProforma,
    eliminarProforma,
    agregarEmpresa,
    actualizarEmpresa,
    eliminarEmpresa,
    agregarIngresoDesdeProforma,
  } = useFinance();
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<Proforma | null>(null);
  const [duplicando, setDuplicando] = useState<Proforma | null>(null);
  const [viendo, setViendo] = useState<Proforma | null>(null);
  const [editandoEmpresa, setEditandoEmpresa] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [solicitando, setSolicitando] = useState<Partial<NewSolicitudPagoInput> | null>(null);
  const [solicitudCreada, setSolicitudCreada] = useState<SolicitudPago | null>(null);
  const solicitudes = useSolicitudesPago();

  const proformas = [...state.proformas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const { empresas } = state;
  const sinEmpresas = empresas.length === 0;
  /** La empresa emisora de una proforma; si fue eliminada, la primera que quede. */
  function empresaDe(p: Proforma): DatosEmpresa {
    return empresas.find((e) => e.id === p.empresaId) ?? empresas[0] ?? DATOS_EMPRESA_VACIOS;
  }
  // Una proforma nueva arranca con la empresa de la última que creaste, y con el diseño predeterminado de esa empresa.
  const empresaUltima = state.proformas[state.proformas.length - 1]?.empresaId;
  function estiloDe(empresaId: string): EstiloProforma {
    return estiloPredeterminado(empresaId, empresas, state.proformas);
  }
  function cartaDe(empresaId: string, fecha: string): DatosCarta {
    return cartaSugerida(empresaId, state.proformas, fecha);
  }
  function guardarEstilo(empresaId: string, estilo: EstiloProforma) {
    actualizarEmpresa(empresaId, { estiloProforma: estilo });
  }
  /** Cuenta para pagos cargada desde una proforma: queda en la empresa. */
  function guardarBanco(empresaId: string, datos: DatosBancarios) {
    actualizarEmpresa(empresaId, datos);
  }

  /**
   * Copia de una proforma como punto de partida de una nueva: siguiente número libre, fecha de hoy y el modelo
   * (diseño, letra y color) que hoy tiene su empresa; las secciones y los textos son los de la copiada.
   */
  function duplicar(p: Proforma) {
    const modelo = estiloDe(p.empresaId);
    setDuplicando({
      ...p,
      diseno: modelo.diseno,
      fuente: modelo.fuente,
      colorAcento: modelo.colorAcento,
      // Si el modelo es Carta y la copiada no (o al revés), la presentación y la nota pasan a las de ese tipo.
      ...textosPara(modelo.diseno, p),
      numero: siguienteNumeroProforma(state.proformas),
      fecha: todayIso(),
      items: p.items.map((it) => ({ ...it, id: newId() })),
    });
    setViendo(null);
  }

  function handleAgregarAIngresos(p: Proforma) {
    agregarIngresoDesdeProforma(p);
    setMensaje(`Se agregó la proforma ${p.numero} a Ingresos de ${monthLabel(monthKeyOfIso(p.fecha))}, como NO COBRADO.`);
    setViendo(null);
  }

  /** Abre la solicitud de pago de esta proforma, con su cliente, servicio y monto ya puestos. */
  function solicitarPago(p: Proforma) {
    setSolicitando(solicitudDesdeProforma(p, state.clientes));
    setViendo(null);
  }

  function handleEliminar(p: Proforma) {
    eliminarProforma(p.id);
    setViendo(null);
    setMensaje(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Proformas</h2>
          <p className="text-sm text-slate-500 mt-1">Generá cotizaciones para tus clientes y descargalas en PDF.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setEditandoEmpresa(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Mis empresas{empresas.length > 1 ? ` (${empresas.length})` : ''}
          </button>
          <button
            onClick={() => setCreando(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 whitespace-nowrap"
          >
            + Nueva proforma
          </button>
        </div>
      </div>

      {mensaje && (
        <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">{mensaje}</p>
      )}

      {sinEmpresas && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          Todavía no registraste ninguna empresa en "Mis empresas" — sus datos aparecen como remitente en cada proforma.
        </p>
      )}

      {proformas.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">
          No tienes proformas todavía. Creá una con "+ Nueva proforma".
        </p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-medium">N.º</th>
                {empresas.length > 1 && <th className="text-left px-4 py-3 font-medium">Empresa</th>}
                <th className="text-left px-4 py-3 font-medium">Cliente</th>
                <th className="text-left px-4 py-3 font-medium">Fecha</th>
                <th className="text-right px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {proformas.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {p.numero}
                    <span
                      className="ml-2 text-xs font-normal text-slate-400"
                      title={p.tipo === 'servicio' ? 'Servicio por horas' : 'Productos / bienes'}
                    >
                      {p.tipo === 'servicio' ? '⏱️' : '📦'}
                    </span>
                  </td>
                  {empresas.length > 1 && <td className="px-4 py-3 text-slate-500">{empresaDe(p).nombre || '—'}</td>}
                  <td className="px-4 py-3 text-slate-600">{p.clienteNombre || '—'}</td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatIsoDate(p.fecha)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                    {formatMonto(totalProforma(p.items))}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => setViendo(p)}
                      className="text-brand-600 hover:underline text-xs font-medium mr-3"
                    >
                      Ver / PDF
                    </button>
                    <button
                      onClick={() => setEditando(p)}
                      className="text-brand-600 hover:underline text-xs font-medium mr-3"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => duplicar(p)}
                      className="text-brand-600 hover:underline text-xs font-medium mr-3"
                    >
                      Duplicar
                    </button>
                    <button
                      onClick={() => handleAgregarAIngresos(p)}
                      className="text-emerald-600 hover:underline text-xs font-medium mr-3"
                    >
                      → Ingresos
                    </button>
                    <button
                      onClick={() => confirm(`¿Eliminar la proforma ${p.numero}?`) && handleEliminar(p)}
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

      {creando && (
        <ProformaForm
          numeroSugerido={siguienteNumeroProforma(state.proformas)}
          empresaInicial={empresaUltima}
          estiloDe={estiloDe}
          onGuardarEstilo={guardarEstilo}
          onGuardarBanco={guardarBanco}
          cartaDe={cartaDe}
          empresas={empresas}
          clientes={state.clientes}
          onSubmit={(input) => agregarProforma(input)}
          onClose={() => setCreando(false)}
        />
      )}
      {duplicando && (
        <ProformaForm
          initial={duplicando}
          titulo={`Duplicar proforma ${state.proformas.find((p) => p.id === duplicando.id)?.numero ?? ''}`}
          numeroSugerido={duplicando.numero}
          estiloDe={estiloDe}
          onGuardarEstilo={guardarEstilo}
          onGuardarBanco={guardarBanco}
          cartaDe={cartaDe}
          empresas={empresas}
          clientes={state.clientes}
          onSubmit={(input) => agregarProforma(input)}
          onClose={() => setDuplicando(null)}
        />
      )}
      {editando && (
        <ProformaForm
          initial={editando}
          numeroSugerido={editando.numero}
          estiloDe={estiloDe}
          onGuardarEstilo={guardarEstilo}
          onGuardarBanco={guardarBanco}
          cartaDe={cartaDe}
          empresas={empresas}
          clientes={state.clientes}
          onSubmit={(input) => actualizarProforma(editando.id, input)}
          onClose={() => setEditando(null)}
        />
      )}
      {viendo && (
        <ProformaPreview
          proforma={viendo}
          datosEmpresa={empresaDe(viendo)}
          onClose={() => setViendo(null)}
          onEditar={() => {
            setEditando(viendo);
            setViendo(null);
          }}
          onEliminar={() => handleEliminar(viendo)}
          onDuplicar={() => duplicar(viendo)}
          onAgregarAIngresos={() => handleAgregarAIngresos(viendo)}
          onSolicitarPago={() => solicitarPago(viendo)}
        />
      )}
      {solicitando && (
        <SolicitudPagoForm
          titulo="Nueva solicitud de pago"
          initial={solicitando}
          empresas={empresas}
          clientes={state.clientes}
          proformas={state.proformas}
          solicitudes={state.solicitudesPago}
          plantillas={state.plantillasDocumento}
          estiloDe={solicitudes.estiloDe}
          onGuardarEstilo={solicitudes.guardarEstilo}
          onGuardarBanco={solicitudes.guardarBanco}
          onSubmit={(input) => {
            const guardada = solicitudes.guardar(input);
            setSolicitudCreada(guardada);
            setMensaje(`Se creó la solicitud de pago N° ${guardada.numero}. La encuentras en "Solicitudes de pago".`);
          }}
          onClose={() => setSolicitando(null)}
        />
      )}
      {solicitudCreada && (
        <SolicitudPagoVista
          solicitud={solicitudCreada}
          empresa={solicitudes.empresaDe(solicitudCreada)}
          plantillas={state.plantillasDocumento}
          onClose={() => setSolicitudCreada(null)}
        />
      )}
      {editandoEmpresa && (
        <EmpresasModal
          empresas={empresas}
          proformas={state.proformas}
          onAgregar={agregarEmpresa}
          onActualizar={actualizarEmpresa}
          onEliminar={eliminarEmpresa}
          onClose={() => setEditandoEmpresa(false)}
        />
      )}
    </div>
  );
}
