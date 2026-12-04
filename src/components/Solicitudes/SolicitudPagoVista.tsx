import type { ReactNode } from 'react';
import type { DatosEmpresa, PlantillaDocumento, SolicitudPago } from '../../types';
import { valoresVariables, variablesFaltantes, variablesFaltantesEn } from '../../lib/documentos';
import { valoresSolicitud } from '../../lib/solicitudPago';
import { DocumentoHoja } from '../Cotizaciones/DocumentoHoja';
import { DocumentosPreview, type PaginaDocumento } from '../Cotizaciones/DocumentosPreview';
import { SolicitudPagoDocumento } from './SolicitudPagoDocumento';

/** Datos que salen de "Mis empresas" (el resto se completa en la propia solicitud), con el nombre que ve el usuario. */
const DATOS_DE_EMPRESA: Record<string, string> = {
  NOMBRE: 'nombre',
  RAZON_SOCIAL: 'nombre',
  DNI: 'DNI',
  RUC: 'RUC',
  DOMICILIO: 'domicilio',
  CELULAR: 'celular',
  EMAIL: 'correo',
  BANCO: 'banco',
  CUENTA: 'N.° de cuenta',
  CCI: 'CCI',
};

/** Datos de la propia solicitud, con el nombre del campo del formulario. */
const DATOS_DE_SOLICITUD: Record<string, string> = {
  CIUDAD: 'lugar',
  ENTIDAD: 'cliente',
  ENTIDAD_MAYUS: 'cliente',
  SERVICIO: 'servicio',
  SERVICIO_MAYUS: 'servicio',
  OBJETO: 'servicio',
  MONTO: 'monto',
  MONTO_LETRAS: 'monto',
  ORDEN: 'N.° de orden',
  N_ORDEN: 'N.° de orden',
  FECHA_ORDEN: 'fecha de la orden',
  SIAF: 'expediente SIAF',
};

function nombres(claves: string[], diccionario: Record<string, string>): string {
  return [...new Set(claves.map((c) => diccionario[c] ?? c))].join(', ');
}

/**
 * Vista para imprimir una solicitud de pago: la carta y, en el mismo PDF, los
 * documentos de Cotizaciones que se eligieron (ej. carta de autorización CCI).
 */
export function SolicitudPagoVista({
  solicitud: s,
  empresa,
  plantillas,
  onClose,
  acciones,
}: {
  solicitud: SolicitudPago;
  empresa: DatosEmpresa;
  plantillas: PlantillaDocumento[];
  onClose: () => void;
  acciones?: ReactNode;
}) {
  const extras = s.plantillaIds
    .map((id) => plantillas.find((p) => p.id === id))
    .filter((p): p is PlantillaDocumento => !!p);
  const valoresExtras = valoresVariables(
    { entidad: s.clienteNombre, ciudad: s.lugar, numeroSolicitud: '', fecha: s.fecha, objeto: s.servicio },
    empresa,
    null,
    s.monto > 0 ? s.monto : null,
  );

  const paginas: PaginaDocumento[] = [
    {
      id: 'carta',
      nombre: `Carta N° ${s.numero}`,
      contenido: <SolicitudPagoDocumento solicitud={s} empresa={empresa} />,
    },
    ...extras.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      contenido: <DocumentoHoja plantilla={p} valores={valoresExtras} empresa={empresa} />,
    })),
  ];

  // Qué falta en cada documento, para decir en el aviso quién lo pide y dónde se completa.
  const porDocumento = [
    {
      nombre: 'la carta',
      extra: false,
      faltan: variablesFaltantesEn([s.cuerpo, s.cierre, ...s.adjuntos], valoresSolicitud(s, empresa)),
    },
    ...extras.map((p) => ({ nombre: `"${p.nombre}"`, extra: true, faltan: variablesFaltantes([p], valoresExtras) })),
  ];
  if (!s.lugar.trim()) porDocumento[0].faltan.push('CIUDAD');
  if (s.datosBancarios && !(empresa.banco || empresa.numeroCuenta || empresa.numeroCci)) {
    porDocumento[0].faltan.push('BANCO', 'CCI');
  }
  const deSolicitud = porDocumento.flatMap((d) => d.faltan.filter((v) => !(v in DATOS_DE_EMPRESA)));
  const deEmpresa = porDocumento.flatMap((d) => d.faltan.filter((v) => v in DATOS_DE_EMPRESA));
  const docsConDatosDeEmpresa = porDocumento.filter((d) => d.faltan.some((v) => v in DATOS_DE_EMPRESA));
  const quien = empresa.nombre || 'tu empresa';

  const avisos: string[] = [];
  if (deSolicitud.length > 0) {
    avisos.push(`Completa en la solicitud (botón "Editar"): ${nombres(deSolicitud, DATOS_DE_SOLICITUD)}.`);
  }
  if (deEmpresa.length > 0) {
    const soloExtras = docsConDatosDeEmpresa.every((d) => d.extra);
    avisos.push(
      `A ${quien} le faltan ${nombres(deEmpresa, DATOS_DE_EMPRESA)}, que ${docsConDatosDeEmpresa.length > 1 ? 'usan' : 'usa'} ${docsConDatosDeEmpresa
        .map((d) => d.nombre)
        .join(' y ')}. Cárgalos en Proformas → "Mis empresas"${soloExtras ? ', o quita ese documento con "Editar"' : ''}.`,
    );
  }
  if (avisos.length > 0) avisos.push('Mientras tanto, lo que falta sale resaltado en amarillo en el documento.');
  const sinFirma = (s.firma || extras.some((p) => p.firma)) && !empresa.firma;
  if (sinFirma) avisos.push(`${quien} no tiene imagen de firma: sale solo la línea para firmar.`);
  if (extras.some((p) => p.huella) && !empresa.huella) avisos.push(`${quien} no tiene imagen de huella cargada.`);

  return (
    <DocumentosPreview
      titulo={`SOLICITUD DE PAGO ${s.numero}${s.clienteNombre ? ` - ${s.clienteNombre}` : ''}`}
      paginas={paginas}
      avisos={avisos}
      onClose={onClose}
      acciones={acciones}
    />
  );
}
