import type { ReactNode } from 'react';
import type { DatosEmpresa, PlantillaDocumento, SolicitudPago } from '../../types';
import { valoresVariables, variablesFaltantes, variablesFaltantesEn } from '../../lib/documentos';
import { valoresSolicitud } from '../../lib/solicitudPago';
import { DocumentoHoja } from '../Cotizaciones/DocumentoHoja';
import { DocumentosPreview, type PaginaDocumento } from '../Cotizaciones/DocumentosPreview';
import { SolicitudPagoDocumento } from './SolicitudPagoDocumento';

/** Datos que salen de "Mis empresas" (el resto se completa en la propia solicitud). */
const DATOS_DE_EMPRESA = new Set(['NOMBRE', 'DNI', 'RUC', 'RAZON_SOCIAL', 'DOMICILIO', 'CELULAR', 'EMAIL', 'BANCO', 'CUENTA', 'CCI']);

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

  const faltantes = new Set([
    ...variablesFaltantesEn([s.cuerpo, s.cierre, ...s.adjuntos], valoresSolicitud(s, empresa)),
    ...variablesFaltantes(extras, valoresExtras),
  ]);
  const avisos = [...faltantes].map(
    (v) =>
      `Falta ${v}: sale resaltado en amarillo. ${
        DATOS_DE_EMPRESA.has(v) ? 'Cárgalo en Proformas → "Mis empresas".' : 'Complétalo con "Editar".'
      }`,
  );
  if (s.firma && !empresa.firma) avisos.push(`${empresa.nombre || 'Tu empresa'} no tiene imagen de firma cargada.`);
  if (extras.some((p) => p.firma) && !empresa.firma && !s.firma) avisos.push('Tu empresa no tiene imagen de firma cargada.');
  if (extras.some((p) => p.huella) && !empresa.huella) avisos.push('Tu empresa no tiene imagen de huella cargada.');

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
