import { Fragment, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { totalProforma } from '../../lib/calculations';
import { claveNombre, historialCliente } from '../../lib/clientes';
import { formatIsoDate } from '../../lib/monthUtils';
import type { Cliente } from '../../types';
import { ClienteForm } from './ClienteForm';

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

type Formulario = { cliente?: Cliente };

/**
 * Registro de clientes: se llena solo con los clientes de tus proformas,
 * cotizaciones y solicitudes de pago, y al escribir uno en esos formularios
 * se completan sus datos (RUC, dirección, a quién va dirigido y su cargo).
 */
export function ClientesPage() {
  const { state, agregarCliente, actualizarCliente, eliminarCliente } = useFinance();
  const { clientes, proformas, paquetesCotizacion, solicitudesPago } = state;
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);

  const filtro = claveNombre(busqueda);
  const visibles = [...clientes]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .filter(
      (c) =>
        !filtro ||
        [c.nombre, c.ruc, c.contacto, c.cargo, c.direccion].some((campo) => claveNombre(campo).includes(filtro)),
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Clientes</h2>
          <p className="text-sm text-slate-500 mt-1">
            Al escribir un cliente en una proforma, cotización o solicitud de pago, sus datos se completan solos. Los
            nuevos se agregan aquí al guardar.
          </p>
        </div>
        <button
          onClick={() => setFormulario({})}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 whitespace-nowrap"
        >
          + Nuevo cliente
        </button>
      </div>

      {clientes.length > 0 && (
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, RUC, contacto…"
          className="w-full sm:w-80 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      )}

      {clientes.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 p-8 text-center space-y-2">
          <p className="text-sm text-slate-600">Todavía no tienes clientes registrados.</p>
          <p className="text-xs text-slate-400">
            Agrégalos con "+ Nuevo cliente", o se registran solos al guardar una proforma o una solicitud de pago.
          </p>
        </div>
      ) : visibles.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">Ningún cliente coincide con "{busqueda}".</p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Cliente</th>
                <th className="text-left px-4 py-3 font-medium">Dirigido a</th>
                <th className="text-right px-4 py-3 font-medium">Proformas</th>
                <th className="text-right px-4 py-3 font-medium">Por cobrar</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibles.map((c) => {
                const h = historialCliente(c, proformas, paquetesCotizacion, solicitudesPago);
                const cotizado = h.proformas.reduce((s, p) => s + totalProforma(p.items), 0);
                const porCobrar = h.solicitudes.filter((s) => !s.pagada).reduce((t, s) => t + s.monto, 0);
                const abierto = abiertoId === c.id;
                const conHistorial = h.proformas.length + h.cotizaciones.length + h.solicitudes.length > 0;
                return (
                  <Fragment key={c.id}>
                    <tr className="hover:bg-slate-50 align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{c.nombre}</div>
                        <div className="text-xs text-slate-400">
                          {[c.ruc && `RUC ${c.ruc}`, c.direccion].filter(Boolean).join(' · ') || 'Sin RUC ni dirección'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-600">{c.contacto || '—'}</div>
                        {c.cargo && <div className="text-xs text-slate-400">{c.cargo}</div>}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="text-slate-700">{h.proformas.length}</div>
                        {cotizado > 0 && <div className="text-xs text-slate-400">{formatMonto(cotizado)}</div>}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {porCobrar > 0 ? (
                          <span className="font-semibold text-amber-700">{formatMonto(porCobrar)}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {conHistorial && (
                          <button
                            onClick={() => setAbiertoId(abierto ? null : c.id)}
                            className="text-brand-600 hover:underline text-xs font-medium mr-3"
                          >
                            {abierto ? 'Ocultar' : 'Historial'}
                          </button>
                        )}
                        <button
                          onClick={() => setFormulario({ cliente: c })}
                          className="text-brand-600 hover:underline text-xs font-medium mr-3"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() =>
                            confirm(
                              `¿Quitar a ${c.nombre} de tus clientes? Sus proformas y solicitudes no se borran.`,
                            ) && eliminarCliente(c.id)
                          }
                          className="text-rose-600 hover:underline text-xs font-medium"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                    {abierto && (
                      <tr className="bg-slate-50/60">
                        <td colSpan={5} className="px-4 pb-4 pt-1">
                          <div className="grid sm:grid-cols-3 gap-4 text-xs">
                            <Historial
                              titulo="Proformas"
                              filas={h.proformas
                                .sort((a, b) => b.fecha.localeCompare(a.fecha))
                                .map((p) => ({
                                  id: p.id,
                                  texto: `${p.numero} · ${formatIsoDate(p.fecha)}`,
                                  monto: formatMonto(totalProforma(p.items)),
                                }))}
                            />
                            <Historial
                              titulo="Solicitudes de pago"
                              filas={h.solicitudes
                                .sort((a, b) => b.fecha.localeCompare(a.fecha))
                                .map((s) => ({
                                  id: s.id,
                                  texto: `${s.numero} · ${formatIsoDate(s.fecha)}`,
                                  monto: `${formatMonto(s.monto)} ${s.pagada ? '✓' : '(pendiente)'}`,
                                }))}
                            />
                            <Historial
                              titulo="Cotizaciones"
                              filas={h.cotizaciones
                                .sort((a, b) => b.fecha.localeCompare(a.fecha))
                                .map((q) => ({
                                  id: q.id,
                                  texto: `N.° ${q.numeroSolicitud || 'S/N'} · ${formatIsoDate(q.fecha)}`,
                                  monto: '',
                                }))}
                            />
                          </div>
                          {c.notas && <p className="mt-3 text-xs text-slate-500">📝 {c.notas}</p>}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {formulario && (
        <ClienteForm
          initial={formulario.cliente}
          clientes={clientes}
          onSubmit={(input) =>
            formulario.cliente ? actualizarCliente(formulario.cliente.id, input) : agregarCliente(input)
          }
          onClose={() => setFormulario(null)}
        />
      )}
    </div>
  );
}

function Historial({ titulo, filas }: { titulo: string; filas: { id: string; texto: string; monto: string }[] }) {
  return (
    <div>
      <p className="font-semibold text-slate-600 mb-1">
        {titulo} ({filas.length})
      </p>
      {filas.length === 0 ? (
        <p className="text-slate-400">Ninguna.</p>
      ) : (
        <ul className="space-y-0.5">
          {filas.map((f) => (
            <li key={f.id} className="flex justify-between gap-2 text-slate-500">
              <span>{f.texto}</span>
              <span className="text-slate-600 whitespace-nowrap">{f.monto}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
