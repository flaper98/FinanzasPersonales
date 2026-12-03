import { useState } from 'react';
import type { Cliente, NewClienteInput } from '../../types';
import { Modal } from '../common/Modal';
import { CLIENTE_VACIO, buscarCliente } from '../../lib/clientes';

const inputClase =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{etiqueta}</label>
      {children}
    </div>
  );
}

export function ClienteForm({
  initial,
  clientes,
  onSubmit,
  onClose,
}: {
  /** Cliente a editar; sin él es uno nuevo. */
  initial?: Cliente;
  /** Todos los clientes, para no registrar dos veces al mismo. */
  clientes: Cliente[];
  onSubmit: (input: NewClienteInput) => void;
  onClose: () => void;
}) {
  const [datos, setDatos] = useState<NewClienteInput>(() => {
    if (!initial) return { ...CLIENTE_VACIO };
    const { id: _id, ...resto } = initial;
    return { ...CLIENTE_VACIO, ...resto };
  });

  function cambiar<K extends keyof NewClienteInput>(clave: K, valor: NewClienteInput[K]) {
    setDatos((prev) => ({ ...prev, [clave]: valor }));
  }

  const repetido = buscarCliente(
    clientes.filter((c) => c.id !== initial?.id),
    datos.nombre,
    datos.ruc,
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (repetido) return;
    const limpio = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, v.trim()])) as NewClienteInput;
    onSubmit(limpio);
    onClose();
  }

  return (
    <Modal title={initial ? `Editar ${initial.nombre}` : 'Nuevo cliente'} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-[1fr_11rem] gap-3">
          <Campo etiqueta="Nombre / razón social">
            <input
              required
              autoFocus
              value={datos.nombre}
              onChange={(e) => cambiar('nombre', e.target.value)}
              placeholder="Municipalidad Distrital de Tahuanía"
              className={inputClase}
            />
          </Campo>
          <Campo etiqueta="RUC">
            <input
              value={datos.ruc}
              onChange={(e) => cambiar('ruc', e.target.value)}
              inputMode="numeric"
              className={inputClase}
            />
          </Campo>
        </div>
        {repetido && (
          <p className="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
            Ya tienes registrado a <b>{repetido.nombre}</b>
            {repetido.ruc ? ` (RUC ${repetido.ruc})` : ''}. Edítalo desde la lista en vez de crearlo otra vez.
          </p>
        )}

        <Campo etiqueta="Dirección">
          <input
            value={datos.direccion}
            onChange={(e) => cambiar('direccion', e.target.value)}
            placeholder="Jr. 7 de Junio S/N – Tahuanía, Atalaya, Ucayali"
            className={inputClase}
          />
        </Campo>

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Dirigido a (persona)">
            <input
              value={datos.contacto}
              onChange={(e) => cambiar('contacto', e.target.value)}
              placeholder="Juan Pérez"
              className={inputClase}
            />
          </Campo>
          <Campo etiqueta="Cargo / oficina">
            <input
              value={datos.cargo}
              onChange={(e) => cambiar('cargo', e.target.value)}
              placeholder="Sub Gerente de Logística y Patrimonio"
              className={inputClase}
            />
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Teléfono">
            <input value={datos.telefono} onChange={(e) => cambiar('telefono', e.target.value)} className={inputClase} />
          </Campo>
          <Campo etiqueta="Correo">
            <input
              type="email"
              value={datos.email}
              onChange={(e) => cambiar('email', e.target.value)}
              className={inputClase}
            />
          </Campo>
        </div>

        <Campo etiqueta="Notas">
          <textarea
            rows={2}
            value={datos.notas}
            onChange={(e) => cambiar('notas', e.target.value)}
            placeholder="Ej.: pagan a 30 días, enviar la factura a mesa de partes virtual"
            className={inputClase}
          />
        </Campo>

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
            disabled={!!repetido}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
