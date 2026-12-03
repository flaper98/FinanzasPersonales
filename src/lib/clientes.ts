import type { Cliente, NewClienteInput, PaqueteCotizacion, Proforma, SolicitudPago } from '../types';

/**
 * Registro de clientes. Las proformas, cotizaciones y solicitudes guardan su
 * propia copia de los datos del cliente (así un documento viejo no cambia si
 * después editas al cliente); el registro sirve para no volver a escribirlos
 * y para ver todo lo que le hiciste a cada uno.
 */

export const CLIENTE_VACIO: NewClienteInput = {
  nombre: '',
  ruc: '',
  direccion: '',
  contacto: '',
  cargo: '',
  telefono: '',
  email: '',
  notas: '',
};

/** Para comparar nombres sin que importen mayúsculas, tildes ni espacios de más. */
export function claveNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Mismo cliente: por RUC si ambos lo tienen, si no por nombre. */
export function esMismoCliente(cliente: Pick<Cliente, 'nombre' | 'ruc'>, nombre: string, ruc: string): boolean {
  if (cliente.ruc.trim() && ruc.trim()) return cliente.ruc.trim() === ruc.trim();
  return claveNombre(cliente.nombre) === claveNombre(nombre);
}

export function buscarCliente(clientes: Cliente[], nombre: string, ruc = ''): Cliente | undefined {
  if (!nombre.trim() && !ruc.trim()) return undefined;
  return clientes.find((c) => esMismoCliente(c, nombre, ruc));
}

/**
 * Agrega el cliente de un documento al registro si todavía no está. Si ya
 * está, completa los datos que le falten; con `actualizar` (documento nuevo)
 * además reemplaza los que cambiaron, porque lo último que escribiste es lo vigente.
 */
export function registrarCliente(
  clientes: Cliente[],
  datos: Partial<NewClienteInput> & { nombre: string },
  nuevoId: () => string,
  actualizar: boolean,
): Cliente[] {
  const limpio = Object.fromEntries(
    Object.entries(datos).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  ) as Partial<NewClienteInput> & { nombre: string };
  if (!limpio.nombre) return clientes;
  const existente = buscarCliente(clientes, limpio.nombre, limpio.ruc ?? '');
  if (!existente) return [...clientes, { ...CLIENTE_VACIO, ...limpio, id: nuevoId() }];

  let cambio = false;
  const combinado: Cliente = { ...existente };
  for (const [clave, valor] of Object.entries(limpio) as [keyof NewClienteInput, string | undefined][]) {
    if (!valor || valor === existente[clave]) continue;
    if (actualizar || !existente[clave]) {
      combinado[clave] = valor;
      cambio = true;
    }
  }
  return cambio ? clientes.map((c) => (c.id === existente.id ? combinado : c)) : clientes;
}

/** La primera vez: arma el registro con los clientes de las proformas y cotizaciones que ya tenías. */
export function clientesDesdeHistorial(
  proformas: Proforma[],
  paquetes: PaqueteCotizacion[],
  nuevoId: () => string,
): Cliente[] {
  let clientes: Cliente[] = [];
  const porFecha = [...proformas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (const p of porFecha) {
    clientes = registrarCliente(
      clientes,
      { nombre: p.clienteNombre, ruc: p.clienteRuc, contacto: p.clienteContacto, cargo: p.clienteCargo },
      nuevoId,
      true,
    );
  }
  for (const q of paquetes) clientes = registrarCliente(clientes, { nombre: q.entidad }, nuevoId, false);
  return clientes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Proformas, cotizaciones y solicitudes de pago de un cliente. */
export function historialCliente(
  cliente: Cliente,
  proformas: Proforma[],
  paquetes: PaqueteCotizacion[],
  solicitudes: SolicitudPago[],
) {
  return {
    proformas: proformas.filter((p) => esMismoCliente(cliente, p.clienteNombre, p.clienteRuc)),
    cotizaciones: paquetes.filter((q) => esMismoCliente(cliente, q.entidad, '')),
    solicitudes: solicitudes.filter((s) => esMismoCliente(cliente, s.clienteNombre, s.clienteRuc)),
  };
}
