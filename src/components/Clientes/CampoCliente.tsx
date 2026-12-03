import { useId } from 'react';
import type { Cliente } from '../../types';
import { buscarCliente, claveNombre } from '../../lib/clientes';

/**
 * Nombre del cliente con sugerencias del registro de clientes: al elegir uno
 * (o escribir su nombre exacto) se completan sus demás datos con `onElegir`.
 */
export function CampoCliente({
  clientes,
  valor,
  ruc = '',
  onChange,
  onElegir,
  className,
  placeholder = 'Escribe o elige de tus clientes',
}: {
  clientes: Cliente[];
  valor: string;
  /** RUC escrito en el formulario, para reconocer al cliente aunque el nombre varíe un poco. */
  ruc?: string;
  onChange: (nombre: string) => void;
  onElegir: (cliente: Cliente) => void;
  className: string;
  placeholder?: string;
}) {
  const listaId = useId();
  const registrado = buscarCliente(clientes, valor, ruc);

  function cambiar(nombre: string) {
    onChange(nombre);
    const elegido = clientes.find((c) => claveNombre(c.nombre) === claveNombre(nombre));
    if (elegido) onElegir(elegido);
  }

  return (
    <>
      <input
        required
        list={listaId}
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />
      <datalist id={listaId}>
        {[...clientes]
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          .map((c) => (
            <option key={c.id} value={c.nombre}>
              {c.ruc ? `RUC ${c.ruc}` : ''}
            </option>
          ))}
      </datalist>
      <p className={`text-xs mt-1 ${registrado ? 'text-emerald-600' : 'text-slate-400'}`}>
        {registrado
          ? '✓ Cliente registrado'
          : valor.trim()
            ? 'Cliente nuevo: se agregará a tus clientes al guardar.'
            : clientes.length > 0
              ? `Tienes ${clientes.length} cliente${clientes.length === 1 ? '' : 's'} registrado${clientes.length === 1 ? '' : 's'}.`
              : 'Se agregará a tus clientes al guardar.'}
      </p>
    </>
  );
}
