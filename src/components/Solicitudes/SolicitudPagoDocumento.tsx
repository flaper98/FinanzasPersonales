import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { DatosEmpresa, SolicitudPago } from '../../types';
import { aplicarVariables } from '../../lib/documentos';
import { fuenteCss, tinte } from '../../lib/proformaDiseno';
import { fechaCarta, lineasReferencia, valoresSolicitud } from '../../lib/solicitudPago';

/** Membrete, rótulos y firma van en una sans sobria; el texto de la carta, en la letra elegida. */
const SANS = 'Arial, Helvetica, sans-serif';

function Rotulo({ children }: { children: ReactNode }) {
  return (
    <div className="pt-[2px] text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--ac)]" style={{ fontFamily: SANS }}>
      {children}
    </div>
  );
}

/**
 * Hoja A4 de la solicitud de pago: membrete de la empresa, número y fecha,
 * destinatario, recuadro de asunto/referencia, el texto (con sus datos
 * variables ya reemplazados), documentos adjuntos numerados y la firma.
 */
export function SolicitudPagoDocumento({ solicitud: s, empresa }: { solicitud: SolicitudPago; empresa: DatosEmpresa }) {
  const valores = valoresSolicitud(s, empresa);
  const referencia = lineasReferencia(s);
  const adjuntos = s.adjuntos.map((a) => a.trim()).filter(Boolean);
  const telefono = empresa.celular ? `Cel. ${empresa.celular}` : empresa.telefono ? `Tel. ${empresa.telefono}` : '';
  const contacto = [empresa.direccion, telefono, empresa.email].filter(Boolean);
  const atencion = [s.clienteContacto, s.clienteCargo].filter(Boolean).join(' – ');
  const identificacion = [empresa.dni && `DNI N° ${empresa.dni}`, empresa.ruc && `RUC N° ${empresa.ruc}`]
    .filter(Boolean)
    .join(' · ');
  // Titular, banco, cuenta y CCI. Si no hay ningún dato bancario, banco y CCI salen resaltados para completarlos;
  // si hay alguno, solo se muestran los que existen (hay quien tiene CCI pero no número de cuenta, o al revés).
  const tieneBanco = !!(empresa.banco || empresa.numeroCuenta || empresa.numeroCci);
  const filasBanco = (
    [
      ['Titular', [empresa.nombre, empresa.ruc && `RUC ${empresa.ruc}`].filter(Boolean).join(' · '), 'TITULAR'],
      ['Banco', empresa.banco, 'BANCO'],
      ['N.° de cuenta', empresa.numeroCuenta, 'CUENTA'],
      ['CCI', empresa.numeroCci, 'CCI'],
    ] as [string, string, string][]
  ).filter(([, valor, clave]) => valor || (!tieneBanco && (clave === 'BANCO' || clave === 'CCI')));
  const colores = {
    '--ac': s.colorAcento,
    '--ac-suave': tinte(s.colorAcento, 0.06),
  } as CSSProperties;

  return (
    <div
      className="doc-hoja doc-pagina bg-white shadow-xl print:shadow-none text-slate-800"
      style={{ ...colores, fontFamily: fuenteCss(s.fuente) }}
    >
      <header className="flex items-start justify-between gap-6" style={{ fontFamily: SANS }}>
        <div className="flex items-center gap-3 min-w-0">
          {s.logo && empresa.logo && <img src={empresa.logo} alt="" className="h-12 max-w-[7rem] object-contain" />}
          <div className="min-w-0">
            <div className="text-[19px] font-bold uppercase leading-tight tracking-[0.04em] text-[var(--ac)]">
              {empresa.nombre}
            </div>
            {empresa.ruc && (
              <div className="mt-1 text-[10px] font-bold tracking-[0.2em] text-[var(--ac)] opacity-80">RUC {empresa.ruc}</div>
            )}
          </div>
        </div>
        <div className="shrink-0 max-w-[45%] text-right text-[9.5px] leading-[1.7] text-slate-500">
          {contacto.map((linea) => (
            <div key={linea}>{linea}</div>
          ))}
        </div>
      </header>
      <div className="mt-3 h-[2px] bg-[var(--ac)]" />

      <div className="mt-7 flex items-baseline justify-between gap-4">
        <div className="text-[14px] font-bold tracking-[0.02em] text-[var(--ac)]" style={{ fontFamily: SANS }}>
          CARTA N° {s.numero}
        </div>
        <div className="text-[11.5px] italic text-slate-600 text-right">{fechaCarta(s.lugar, s.fecha)}</div>
      </div>

      <div className="mt-6 text-[11.5px] leading-[1.6]">
        <div>Señores</div>
        <div className="font-bold uppercase">{s.clienteNombre}</div>
        {s.clienteDireccion && <div>{s.clienteDireccion}</div>}
        {atencion && (
          <div className="mt-1.5">
            <b>Atención:</b> {atencion}
          </div>
        )}
        <div>
          <u>Presente</u>.-
        </div>
      </div>

      {(s.asunto || referencia.length > 0) && (
        <div className="mt-5 grid grid-cols-[6.25rem_1fr] gap-x-3 gap-y-1.5 border border-slate-200 border-l-[3px] border-l-[var(--ac)] bg-[var(--ac-suave)] px-4 py-3 text-[11px] leading-[1.55] break-inside-avoid">
          {s.asunto && (
            <>
              <Rotulo>Asunto</Rotulo>
              <div>{s.asunto}</div>
            </>
          )}
          {referencia.length > 0 && (
            <>
              <Rotulo>Referencia</Rotulo>
              <div>
                {referencia.map((linea) => (
                  <div key={linea}>{linea}</div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div
        className="mt-5 texto-rico text-[11.5px] leading-[1.7]"
        dangerouslySetInnerHTML={{ __html: aplicarVariables(s.cuerpo, valores) }}
      />

      {s.datosBancarios && (
        <div className="mt-4 mb-4 text-[11.5px] leading-[1.7] break-inside-avoid">
          <p>Para el abono, mis datos bancarios son los siguientes:</p>
          <div className="mt-2 grid grid-cols-[6.25rem_1fr] gap-x-3 gap-y-1 border border-slate-200 border-l-[3px] border-l-[var(--ac)] bg-[var(--ac-suave)] px-4 py-3 text-[11px] leading-[1.55]">
            {filasBanco.map(([rotulo, valor, clave]) => (
              <Fragment key={rotulo}>
                <Rotulo>{rotulo}</Rotulo>
                <div className="lining-nums tabular-nums">
                  {valor || <span style={{ background: '#fde68a', color: '#92400e', padding: '0 2px' }}>[{clave}]</span>}
                </div>
              </Fragment>
            ))}
          </div>
        </div>
      )}

      {adjuntos.length > 0 && (
        <div className="mt-[0.6em] text-[11.5px] leading-[1.7] break-inside-avoid">
          <p>Para tal efecto, adjunto la siguiente documentación:</p>
          <ol className="mt-2.5 grid grid-cols-2 gap-x-8 gap-y-2">
            {adjuntos.map((adjunto, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px] leading-snug">
                <span
                  className="mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--ac)] text-[8.5px] font-bold text-white"
                  style={{ fontFamily: SANS }}
                >
                  {i + 1}
                </span>
                <span dangerouslySetInnerHTML={{ __html: aplicarVariables(adjunto, valores) }} />
              </li>
            ))}
          </ol>
        </div>
      )}

      <div
        className="mt-5 texto-rico text-[11.5px] leading-[1.7]"
        dangerouslySetInnerHTML={{ __html: aplicarVariables(s.cierre, valores) }}
      />

      {s.firma && (
        <div className="mx-auto mt-6 w-72 text-center break-inside-avoid" style={{ fontFamily: SANS }}>
          {empresa.firma ? (
            // multiply: el fondo blanco de la imagen (foto o escaneo de la firma) no tapa la línea ni el nombre.
            <img src={empresa.firma} alt="Firma" className="mx-auto -mb-2 h-20 object-contain mix-blend-multiply" />
          ) : (
            <div className="h-16" />
          )}
          <div className="border-t border-slate-700 pt-1.5 text-[11.5px] font-bold uppercase tracking-[0.03em] text-[var(--ac)]">
            {empresa.representante || empresa.nombre}
          </div>
          {identificacion && <div className="mt-0.5 text-[9.5px] text-slate-500">{identificacion}</div>}
        </div>
      )}
    </div>
  );
}
