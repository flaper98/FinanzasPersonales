import type {
  Cliente,
  DatosEmpresa,
  EstiloSolicitud,
  NewSolicitudPagoInput,
  PlantillaDocumento,
  Proforma,
  SolicitudPago,
  TipoOrden,
} from '../types';
import { MESES, valoresVariables } from './documentos';
import { formatIsoDate } from './monthUtils';
import { estiloPredeterminado, partesDescripcion } from './proformaDiseno';
import { totalProforma } from './calculations';
import { buscarCliente } from './clientes';
import { montoEnLetrasFrase } from './text';

/**
 * Solicitud de pago: la carta con que se presentan los entregables de un
 * servicio y se pide su pago. Su texto lleva datos variables entre llaves
 * dobles ({{MONTO}}, {{ORDEN}}, …), como los documentos de Cotizaciones, así
 * cambiar el monto o la orden actualiza toda la carta.
 */

export const TIPOS_ORDEN: { valor: TipoOrden; etiqueta: string }[] = [
  { valor: 'servicio', etiqueta: 'Orden de Servicio' },
  { valor: 'compra', etiqueta: 'Orden de Compra' },
];

export function etiquetaOrden(tipo: TipoOrden): string {
  return TIPOS_ORDEN.find((t) => t.valor === tipo)?.etiqueta ?? 'Orden de Servicio';
}

export const CUERPO_SOLICITUD_DEFAULT = [
  '<p>De mi especial consideración:</p>',
  '<p style="text-align:justify">Tengo el agrado de dirigirme a usted para saludarlo cordialmente y, a la vez, presentar los entregables y solicitar el pago correspondiente al <b>{{SERVICIO_MAYUS}}</b>, en el marco de la {{TIPO_ORDEN}} de la referencia, por el monto de <b>{{MONTO}}</b> ({{MONTO_LETRAS}}).</p>',
  '<p style="text-align:justify">El servicio ha sido culminado conforme a los términos de referencia. Las actividades realizadas y los entregables se detallan en la documentación adjunta.</p>',
].join('');

export const ADJUNTOS_SOLICITUD_DEFAULT = [
  'Factura electrónica',
  'Informe de actividades y entregables',
  'Copia de la {{ORDEN}}',
  'Carta de autorización de abono en cuenta (CCI)',
];

export const CIERRE_SOLICITUD_DEFAULT =
  '<p>Agradeciendo de antemano la atención que brinde a la presente, quedo de usted.</p><p>Atentamente,</p>';

export const VARIABLES_SOLICITUD: { clave: string; descripcion: string }[] = [
  { clave: 'SERVICIO', descripcion: 'Servicio (como lo escribiste)' },
  { clave: 'SERVICIO_MAYUS', descripcion: 'Servicio en MAYÚSCULAS' },
  { clave: 'MONTO', descripcion: 'Monto (S/ 25,000.00)' },
  { clave: 'MONTO_LETRAS', descripcion: 'Monto en letras (Veinticinco mil con 00/100 soles)' },
  { clave: 'ORDEN', descripcion: 'Orden (Orden de Servicio N° 0001116)' },
  { clave: 'TIPO_ORDEN', descripcion: 'Tipo de orden (orden de servicio)' },
  { clave: 'N_ORDEN', descripcion: 'N.° de orden' },
  { clave: 'FECHA_ORDEN', descripcion: 'Fecha de la orden' },
  { clave: 'SIAF', descripcion: 'Expediente SIAF' },
  { clave: 'N_CARTA', descripcion: 'N.° de esta carta' },
  { clave: 'ENTIDAD', descripcion: 'Cliente' },
  { clave: 'ENTIDAD_MAYUS', descripcion: 'Cliente en MAYÚSCULAS' },
  { clave: 'FECHA', descripcion: 'Fecha (25/11/2026)' },
  { clave: 'FECHA_LARGA', descripcion: 'Fecha larga (25 de noviembre del 2026)' },
  { clave: 'NOMBRE', descripcion: 'Tu nombre' },
  { clave: 'DNI', descripcion: 'Tu DNI' },
  { clave: 'RUC', descripcion: 'Tu RUC' },
  { clave: 'BANCO', descripcion: 'Tu banco' },
  { clave: 'CUENTA', descripcion: 'Tu N.° de cuenta' },
  { clave: 'CCI', descripcion: 'Tu CCI' },
];

/** Valor de cada variable de la carta. */
export function valoresSolicitud(s: SolicitudPago, empresa: DatosEmpresa): Record<string, string> {
  const monto = s.monto > 0 ? s.monto : null;
  const base = valoresVariables(
    { entidad: s.clienteNombre, ciudad: s.lugar, numeroSolicitud: s.numero, fecha: s.fecha, objeto: s.servicio },
    empresa,
    null,
    monto,
  );
  const orden = etiquetaOrden(s.tipoOrden);
  return {
    ...base,
    MONTO_LETRAS: monto === null ? '' : montoEnLetrasFrase(monto),
    SERVICIO: s.servicio,
    SERVICIO_MAYUS: s.servicio.toUpperCase(),
    ORDEN: s.numeroOrden ? `${orden} N° ${s.numeroOrden}` : '',
    TIPO_ORDEN: orden.toLowerCase(),
    N_ORDEN: s.numeroOrden,
    FECHA_ORDEN: s.fechaOrden ? formatIsoDate(s.fechaOrden) : '',
    SIAF: s.expedienteSiaf,
    N_CARTA: s.numero,
  };
}

/** Líneas de "Referencia" de la carta: la orden y el expediente SIAF, si se indicaron. */
export function lineasReferencia(s: Pick<SolicitudPago, 'tipoOrden' | 'numeroOrden' | 'fechaOrden' | 'expedienteSiaf'>): string[] {
  const lineas: string[] = [];
  if (s.numeroOrden.trim()) {
    const fecha = s.fechaOrden ? `, de fecha ${formatIsoDate(s.fechaOrden)}` : '';
    lineas.push(`${etiquetaOrden(s.tipoOrden)} N° ${s.numeroOrden.trim()}${fecha}`);
  }
  if (s.expedienteSiaf.trim()) lineas.push(`Expediente SIAF N° ${s.expedienteSiaf.trim()}`);
  return lineas;
}

/** "Bolognesi, 25 de noviembre de 2026". */
export function fechaCarta(lugar: string, fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  const larga = `${Number(dia)} de ${MESES[Number(mes) - 1] ?? ''} de ${anio}`;
  return lugar.trim() ? `${lugar.trim()}, ${larga}` : larga;
}

/** Asunto a partir del servicio: "Presento entregables y solicito pago por el servicio de …". */
export function asuntoSugerido(servicio: string): string {
  const texto = servicio.trim();
  if (!texto) return '';
  const primera = texto.split(/\s+/)[0];
  // "Servicio de…" pasa a "servicio de…"; una sigla o un texto todo en mayúsculas se deja como está.
  const inicio = primera.length > 1 && primera === primera.toUpperCase() ? texto : texto.charAt(0).toLowerCase() + texto.slice(1);
  return `Presento entregables y solicito pago por el ${inicio}`;
}

const PALABRAS_SIN_SIGLA = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y', 'E', 'SAC', 'SA', 'SRL', 'EIRL', 'SAA']);

/** Siglas de la empresa para el número de carta: "FLAVIO ALEXANDRO PEREZ HAYA" → "FAPH". */
export function siglasEmpresa(empresa: Pick<DatosEmpresa, 'nombre'>): string {
  return empresa.nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\./g, '')
    .split(/[^A-Z0-9]+/)
    .filter((p) => p.length > 1 && !PALABRAS_SIN_SIGLA.has(p))
    .map((p) => p[0])
    .join('')
    .slice(0, 6);
}

function propiasPorFecha(empresaId: string, solicitudes: SolicitudPago[]): SolicitudPago[] {
  return solicitudes.filter((s) => s.empresaId === empresaId).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * Siguiente número de carta de una empresa, con su propio correlativo:
 * si su última fue "016-2026-FAPH", sugiere "017-2026-FAPH". Las siglas
 * salen de su última carta (si las cambiaste a mano, se respetan) o de su nombre.
 */
export function siguienteNumeroSolicitud(empresa: DatosEmpresa, solicitudes: SolicitudPago[], anio: number): string {
  const propias = propiasPorFecha(empresa.id, solicitudes);
  let max = 0;
  let sufijo: string | null = null;
  for (const s of propias) {
    const m = /^(\d+)-(\d{4})(?:-(.+))?$/.exec(s.numero.trim());
    if (!m) continue;
    if (Number(m[2]) === anio) max = Math.max(max, Number(m[1]));
    if (m[3]) sufijo = m[3];
  }
  const siglas = sufijo ?? siglasEmpresa(empresa);
  return `${String(max + 1).padStart(3, '0')}-${anio}${siglas ? `-${siglas}` : ''}`;
}

/**
 * Lugar de la fecha: el de su última carta; si no tiene, lo último de su
 * dirección ("… – Bolognesi"); si tampoco, el de tu última carta de cualquier empresa.
 */
export function lugarSugerido(empresa: DatosEmpresa, solicitudes: SolicitudPago[]): string {
  const ultima = propiasPorFecha(empresa.id, solicitudes).reverse().find((s) => s.lugar.trim());
  if (ultima) return ultima.lugar;
  const partes = empresa.direccion.split(/\s[–—-]\s|,/).map((p) => p.trim()).filter(Boolean);
  const ultimaParte = partes.length > 1 ? partes[partes.length - 1] : '';
  if (ultimaParte && ultimaParte.length <= 30 && !/\d/.test(ultimaParte)) return ultimaParte;
  const deOtra = [...solicitudes].sort((a, b) => b.fecha.localeCompare(a.fecha)).find((s) => s.lugar.trim());
  return deOtra?.lugar ?? '';
}

export function estiloDeSolicitud(s: EstiloSolicitud): EstiloSolicitud {
  return {
    cuerpo: s.cuerpo,
    adjuntos: [...s.adjuntos],
    cierre: s.cierre,
    colorAcento: s.colorAcento,
    fuente: s.fuente,
    logo: s.logo,
    firma: s.firma,
    // Las solicitudes y estilos guardados antes de este recuadro lo muestran.
    datosBancarios: s.datosBancarios ?? true,
    plantillaIds: [...s.plantillaIds],
  };
}

/**
 * Con qué texto y formato arranca una solicitud nueva de una empresa:
 * 1. el que guardaste como predeterminado de esa empresa;
 * 2. si no hay, el texto estándar con el formato de su última solicitud;
 * 3. si es su primera, el texto estándar con el color de sus proformas, y la
 *    carta de autorización (CCI) de Cotizaciones si la empresa tiene su CCI cargado.
 */
export function estiloSolicitudPredeterminado(
  empresaId: string,
  empresas: DatosEmpresa[],
  proformas: Proforma[],
  solicitudes: SolicitudPago[],
  plantillas: PlantillaDocumento[],
): EstiloSolicitud {
  const empresa = empresas.find((e) => e.id === empresaId);
  const existentes = new Set(plantillas.map((p) => p.id));
  if (empresa?.estiloSolicitud) {
    const e = estiloDeSolicitud(empresa.estiloSolicitud);
    return { ...e, plantillaIds: e.plantillaIds.filter((id) => existentes.has(id)) };
  }
  const textos = { cuerpo: CUERPO_SOLICITUD_DEFAULT, adjuntos: [...ADJUNTOS_SOLICITUD_DEFAULT], cierre: CIERRE_SOLICITUD_DEFAULT };
  const ultima = propiasPorFecha(empresaId, solicitudes).pop();
  if (ultima) {
    return {
      ...textos,
      colorAcento: ultima.colorAcento,
      fuente: ultima.fuente,
      logo: ultima.logo,
      firma: ultima.firma,
      datosBancarios: ultima.datosBancarios ?? true,
      plantillaIds: ultima.plantillaIds.filter((id) => existentes.has(id)),
    };
  }
  return {
    ...textos,
    colorAcento: estiloPredeterminado(empresaId, empresas, proformas).colorAcento,
    fuente: 'merriweather',
    logo: true,
    firma: true,
    datosBancarios: true,
    plantillaIds: empresa?.numeroCci
      ? plantillas.filter((p) => /autorizaci[oó]n|cci/i.test(p.nombre)).map((p) => p.id)
      : [],
  };
}

/** Datos de una solicitud que salen de una proforma: empresa, cliente, servicio y monto. */
export function solicitudDesdeProforma(
  p: Proforma,
  clientes: Cliente[],
): Pick<
  NewSolicitudPagoInput,
  | 'empresaId'
  | 'proformaId'
  | 'clienteNombre'
  | 'clienteRuc'
  | 'clienteDireccion'
  | 'clienteContacto'
  | 'clienteCargo'
  | 'servicio'
  | 'monto'
> {
  const registrado = buscarCliente(clientes, p.clienteNombre, p.clienteRuc);
  return {
    empresaId: p.empresaId,
    proformaId: p.id,
    clienteNombre: p.clienteNombre,
    clienteRuc: p.clienteRuc || registrado?.ruc || '',
    clienteDireccion: registrado?.direccion ?? '',
    clienteContacto: p.clienteContacto || registrado?.contacto || '',
    clienteCargo: p.clienteCargo || registrado?.cargo || '',
    servicio: p.items[0] ? partesDescripcion(p.items[0].descripcion).titulo : '',
    monto: Math.round(totalProforma(p.items) * 100) / 100,
  };
}
