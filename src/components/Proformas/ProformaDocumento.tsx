import type { CSSProperties, ReactNode } from 'react';
import { formatIsoDate } from '../../lib/monthUtils';
import { totalItemProforma, totalProforma } from '../../lib/calculations';
import { montoEnLetrasFrase, montoEnLetrasSoles } from '../../lib/text';
import { htmlVacio } from '../../lib/html';
import { MESES, aplicarVariables } from '../../lib/documentos';
import { fuenteCss, partesDescripcion, sumarDiasHabiles, tinte } from '../../lib/proformaDiseno';
import type { DatosEmpresa, ItemProforma, Proforma } from '../../types';

/**
 * La hoja de la proforma tal como se imprime, en sus seis diseños. Solo
 * dibuja: los botones (Descargar PDF, Editar, …) están en ProformaPreview.
 *
 * El color de acento llega como variables CSS (--ac, --ac-suave, --ac-medio)
 * para usarlo desde Tailwind con `bg-[var(--ac)]`, etc.
 */

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

/** Número con 2 decimales y sin símbolo, para las celdas de la tabla ("1,250.00"). */
function formatNumero(n: number): string {
  return n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Todo lo que los diseños necesitan, ya calculado y filtrado según los checks de la proforma. */
function datosDocumento(proforma: Proforma, empresa: DatosEmpresa) {
  const op = proforma.opciones;
  const total = totalProforma(proforma.items);
  const esServicio = proforma.tipo === 'servicio';
  const telefonos = [empresa.telefono && `Tel. ${empresa.telefono}`, empresa.celular && `Cel. ${empresa.celular}`]
    .filter(Boolean)
    .join('  ·  ');
  // Datos que se pueden escribir entre llaves en la presentación y las notas, ej. "{{OBJETO}}".
  const valores: Record<string, string> = {
    OBJETO: proforma.items[0] ? partesDescripcion(proforma.items[0].descripcion).titulo : '',
    ENTIDAD: proforma.clienteNombre,
    MONTO: formatMonto(total),
  };
  const introduccion =
    op.introduccion && !htmlVacio(proforma.introduccion) ? aplicarVariables(proforma.introduccion, valores) : '';
  const notas = op.notas && !htmlVacio(proforma.nota) ? aplicarVariables(proforma.nota, valores) : '';
  const hayBanco = op.datosBancarios && !!(empresa.banco || empresa.numeroCuenta || empresa.numeroCci);
  return {
    op,
    total,
    esServicio,
    totalHoras: proforma.items.reduce((sum, it) => sum + it.cantidad, 0),
    logo: op.logo ? empresa.logo : '',
    contacto: op.contactoEmisor ? [empresa.direccion, telefonos, empresa.email].filter(Boolean) : [],
    atencion: op.atencionCliente ? proforma.clienteContacto : '',
    cargo: op.atencionCliente ? proforma.clienteCargo : '',
    fechaEmision: formatIsoDate(proforma.fecha),
    validez: op.validez && proforma.validezDias > 0 ? `${proforma.validezDias} días hábiles` : '',
    validaHasta:
      op.validez && proforma.validezDias > 0
        ? formatIsoDate(sumarDiasHabiles(proforma.fecha, proforma.validezDias))
        : '',
    letras: op.montoEnLetras ? montoEnLetrasSoles(total) : '',
    introduccion,
    notas,
    hayBanco,
    hayPie: !!notas || hayBanco || op.firma,
    colCantidad: esServicio ? 'Horas' : 'Cant.',
    colPrecio: esServicio ? 'Tarifa/Hora' : 'P. Unit.',
  };
}
type Datos = ReturnType<typeof datosDocumento>;

function TextoRico({ html, className = '' }: { html: string; className?: string }) {
  return <div className={`texto-rico ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Primera línea del ítem como título, el resto como detalle en gris. */
function Descripcion({ item }: { item: ItemProforma }) {
  const { titulo, detalle } = partesDescripcion(item.descripcion);
  return (
    <>
      <div className="font-semibold text-slate-900 leading-snug">{titulo}</div>
      {detalle && <div className="mt-1 whitespace-pre-line text-slate-500 leading-relaxed">{detalle}</div>}
    </>
  );
}

/** Lista de pares etiqueta/valor; omite los que no tienen valor. */
function Campos({ filas, claseEtiqueta }: { filas: [string, string | undefined][]; claseEtiqueta: string }) {
  return (
    <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1 content-start">
      {filas
        .filter(([, valor]) => valor)
        .map(([etiqueta, valor]) => (
          <div key={etiqueta} className="contents">
            <dt className={claseEtiqueta}>{etiqueta}</dt>
            <dd className="text-slate-700">{valor}</dd>
          </div>
        ))}
    </dl>
  );
}

function Logo({ src }: { src: string }) {
  return src ? <img src={src} alt="Logo" className="max-h-16 max-w-[9rem] object-contain shrink-0" /> : null;
}

function BloqueFirma({ empresa, claseLinea }: { empresa: DatosEmpresa; claseLinea: string }) {
  return (
    <div className="flex flex-col justify-end text-center">
      {empresa.firma ? (
        <img src={empresa.firma} alt="Firma" className="h-16 mx-auto mb-1 object-contain" />
      ) : (
        <div className="h-16" />
      )}
      <div className={`border-t pt-1.5 ${claseLinea}`}>
        <div className="font-semibold text-slate-900">{empresa.nombre}</div>
        {empresa.ruc && <div className="text-slate-500">RUC {empresa.ruc}</div>}
      </div>
    </div>
  );
}

/** Términos, forma de pago y firma, al pie de la hoja. */
function Pie({
  d,
  empresa,
  claseEtiqueta,
  claseBanco,
  claseLineaFirma,
}: {
  d: Datos;
  empresa: DatosEmpresa;
  claseEtiqueta: string;
  claseBanco: string;
  claseLineaFirma: string;
}) {
  if (!d.hayPie) return null;
  return (
    <div className="grid grid-cols-[1fr_14rem] gap-x-10 break-inside-avoid">
      <div className="space-y-4 min-w-0">
        {d.notas && (
          <div>
            <div className={`${claseEtiqueta} mb-1.5`}>Términos y condiciones</div>
            <TextoRico html={d.notas} className="text-slate-600" />
          </div>
        )}
        {d.hayBanco && (
          <div className={claseBanco}>
            <div className={`${claseEtiqueta} mb-1.5`}>Forma de pago</div>
            <Campos
              claseEtiqueta="font-medium text-slate-500"
              filas={[
                ['Banco', empresa.banco],
                ['Titular', empresa.nombre],
                ['N.° de cuenta', empresa.numeroCuenta],
                ['CCI', empresa.numeroCci],
              ]}
            />
          </div>
        )}
      </div>
      {d.op.firma ? <BloqueFirma empresa={empresa} claseLinea={claseLineaFirma} /> : <div />}
    </div>
  );
}

/* ───────────────────────────── Clásico ───────────────────────────── */

const COL_NUM = '2.75rem';
const COL_CANT = '4.5rem';
const COL_PRECIO = '6.5rem';
const COL_TOTAL = '6.75rem';

/** Líneas verticales entre columnas que recorren toda la altura del recuadro aunque haya pocos ítems. */
function lineasColumnas(color: string): CSSProperties {
  return {
    backgroundImage: Array(4).fill(`linear-gradient(${color}, ${color})`).join(', '),
    backgroundRepeat: 'no-repeat',
    backgroundSize: '1px 100%',
    backgroundPosition: [
      `${COL_NUM} 0`,
      `calc(100% - ${COL_TOTAL} - ${COL_PRECIO} - ${COL_CANT}) 0`,
      `calc(100% - ${COL_TOTAL} - ${COL_PRECIO}) 0`,
      `calc(100% - ${COL_TOTAL}) 0`,
    ].join(', '),
  };
}

function Clasico({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const etiqueta = 'font-bold uppercase text-black';
  return (
    <>
      <header className="flex items-start justify-between gap-6">
        <div className="flex items-start gap-4 min-w-0">
          <Logo src={d.logo} />
          <div className="min-w-0">
            <div className="text-[20px] font-bold text-black leading-tight">{empresa.nombre || 'Tu empresa'}</div>
            <div className="mt-1.5 space-y-0.5 text-slate-600 leading-snug">
              {d.contacto.map((linea) => (
                <div key={linea}>{linea}</div>
              ))}
            </div>
          </div>
        </div>
        <div className="w-60 shrink-0 border-2 border-black text-center text-black">
          {empresa.ruc && <div className="py-2 text-[14px] tracking-wide">R.U.C. {empresa.ruc}</div>}
          <div className="bg-neutral-200 py-2.5 text-[17px] font-bold tracking-[0.2em]">PROFORMA</div>
          <div className="py-2 text-[14px] tracking-wide">N.° {proforma.numero}</div>
        </div>
      </header>

      <section className="mt-5 border border-black px-3 py-2.5 grid grid-cols-[1fr_auto] gap-x-10">
        <Campos
          claseEtiqueta={etiqueta}
          filas={[
            ['Señor(es)', proforma.clienteNombre || '—'],
            ['RUC', proforma.clienteRuc],
            ['Atención', d.atencion],
            ['Cargo', d.cargo],
          ]}
        />
        <Campos
          claseEtiqueta={etiqueta}
          filas={[
            ['Fecha emisión', d.fechaEmision],
            ['Validez', d.validez],
            ['Moneda', 'SOLES'],
          ]}
        />
      </section>

      {d.introduccion && <TextoRico html={d.introduccion} className="mt-4 text-slate-700" />}

      {/* El recuadro de ítems crece para ocupar la hoja y deja los totales al pie. */}
      <section className="proforma-items mt-4 grow flex flex-col border border-black">
        <div className="grow" style={lineasColumnas('#000')}>
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              <col style={{ width: COL_NUM }} />
              <col />
              <col style={{ width: COL_CANT }} />
              <col style={{ width: COL_PRECIO }} />
              <col style={{ width: COL_TOTAL }} />
            </colgroup>
            <thead>
              <tr className="bg-black text-white text-[10px] uppercase tracking-wider">
                <th className="px-2 py-2 text-center font-bold">N.°</th>
                <th className="px-3 py-2 text-left font-bold">Descripción</th>
                <th className="px-2 py-2 text-center font-bold">{d.colCantidad}</th>
                <th className="px-3 py-2 text-right font-bold">{d.colPrecio}</th>
                <th className="px-3 py-2 text-right font-bold">Importe</th>
              </tr>
            </thead>
            <tbody>
              {proforma.items.map((item, idx) => (
                <tr key={item.id} className="align-top break-inside-avoid">
                  <td className="px-2 py-2.5 text-center text-slate-600">{String(idx + 1).padStart(2, '0')}</td>
                  <td className="px-3 py-2.5 break-words">
                    <Descripcion item={item} />
                  </td>
                  <td className="px-2 py-2.5 text-center tabular-nums">{item.cantidad}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumero(item.precioUnitario)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-black">
                    {formatNumero(totalItemProforma(item))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex border-t border-black break-inside-avoid">
          <div className="flex-1 px-3 py-2.5 flex items-center tracking-wide text-black">{d.letras}</div>
          <div className="border-l border-black px-3 py-2 space-y-1" style={{ width: `calc(${COL_PRECIO} + ${COL_TOTAL})` }}>
            {d.esServicio && (
              <div className="flex justify-between text-slate-600">
                <span className="font-bold uppercase">Total horas</span>
                <span className="tabular-nums">{d.totalHoras}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-black">
              <span className="font-bold uppercase">Total</span>
              <span className="text-[15px] font-bold tabular-nums">{formatMonto(d.total)}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6">
        <Pie
          d={d}
          empresa={empresa}
          claseEtiqueta={etiqueta}
          claseBanco="border border-black px-3 py-2.5"
          claseLineaFirma="border-black"
        />
      </div>
    </>
  );
}

/* ───────────────────────────── Moderno ───────────────────────────── */

function Moderno({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const etiqueta = 'text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--ac)]';
  return (
    <>
      <div className="h-1.5 rounded-full bg-[var(--ac)]" />

      <header className="mt-7 flex items-start justify-between gap-8">
        <div className="flex items-center gap-4 min-w-0">
          <Logo src={d.logo} />
          <div className="min-w-0">
            <div className="text-[21px] font-bold text-slate-900 leading-tight tracking-tight">
              {empresa.nombre || 'Tu empresa'}
            </div>
            {d.contacto.length > 0 && (
              <div className="mt-1.5 space-y-0.5 text-slate-500 leading-snug">
                {d.contacto.map((linea) => (
                  <div key={linea}>{linea}</div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[30px] font-extrabold tracking-tight leading-none text-[var(--ac)]">PROFORMA</div>
          <div className="mt-2 text-[14px] font-semibold text-slate-700 tabular-nums">N.° {proforma.numero}</div>
          {empresa.ruc && (
            <div className="mt-2 inline-block rounded-full bg-[var(--ac-suave)] px-3 py-1 text-[10.5px] font-semibold text-[var(--ac)] tabular-nums">
              RUC {empresa.ruc}
            </div>
          )}
        </div>
      </header>

      <section className="mt-7 grid grid-cols-[1.5fr_1fr] gap-4">
        <div className="rounded-xl bg-[var(--ac-suave)] px-4 py-3.5">
          <div className={etiqueta}>Cliente</div>
          <div className="mt-1 text-[14px] font-semibold text-slate-900 leading-snug">{proforma.clienteNombre || '—'}</div>
          <div className="mt-1 space-y-0.5 text-slate-600">
            {proforma.clienteRuc && <div>RUC {proforma.clienteRuc}</div>}
            {d.atencion && (
              <div>
                Atención: <span className="font-medium text-slate-800">{d.atencion}</span>
                {d.cargo && <span className="text-slate-500"> · {d.cargo}</span>}
              </div>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 px-4 py-3.5">
          <div className={etiqueta}>Detalles</div>
          <dl className="mt-1.5 space-y-1">
            {(
              [
                ['Emisión', d.fechaEmision],
                ['Validez', d.validez],
                ['Válida hasta', d.validaHasta],
                ['Moneda', 'Soles (PEN)'],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-medium text-slate-800 text-right">{v}</dd>
                </div>
              ))}
          </dl>
        </div>
      </section>

      {d.introduccion && <TextoRico html={d.introduccion} className="mt-6 text-slate-700 leading-relaxed" />}

      {/* Como antes: el recuadro de ítems crece hasta el pie de la hoja, con líneas de columna y el total adentro. */}
      <section className="proforma-items mt-6 grow flex flex-col rounded-lg border border-slate-300 overflow-hidden">
        <div className="grow" style={lineasColumnas('#cbd5e1')}>
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              <col style={{ width: COL_NUM }} />
              <col />
              <col style={{ width: COL_CANT }} />
              <col style={{ width: COL_PRECIO }} />
              <col style={{ width: COL_TOTAL }} />
            </colgroup>
            <thead>
              <tr className="bg-[var(--ac)] text-white text-[10px] uppercase tracking-wider">
                <th className="px-2 py-2 text-center font-bold">N.°</th>
                <th className="px-3 py-2 text-left font-bold">Descripción</th>
                <th className="px-2 py-2 text-center font-bold">{d.colCantidad}</th>
                <th className="px-3 py-2 text-right font-bold">{d.colPrecio}</th>
                <th className="px-3 py-2 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              {proforma.items.map((item, idx) => (
                <tr key={item.id} className="align-top break-inside-avoid">
                  <td className="px-2 py-2.5 text-center text-slate-500 tabular-nums">{String(idx + 1).padStart(2, '0')}</td>
                  <td className="px-3 py-2.5 break-words">
                    <Descripcion item={item} />
                  </td>
                  <td className="px-2 py-2.5 text-center tabular-nums">{item.cantidad}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumero(item.precioUnitario)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                    {formatNumero(totalItemProforma(item))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex border-t border-slate-300 break-inside-avoid">
          <div className="flex-1 px-3 py-3 flex items-center tracking-wide text-slate-800">{d.letras}</div>
          <div
            className="border-l border-slate-300 bg-[var(--ac-suave)] px-3 py-2.5 space-y-1"
            style={{ width: `calc(${COL_PRECIO} + ${COL_TOTAL})` }}
          >
            {d.esServicio && (
              <div className="flex justify-between text-slate-600">
                <span className="font-bold uppercase">Total horas</span>
                <span className="tabular-nums">{d.totalHoras}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-slate-900">
              <span className="font-bold uppercase">Total</span>
              <span className="text-[16px] font-bold tabular-nums">{formatMonto(d.total)}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6" />

      <Pie
        d={d}
        empresa={empresa}
        claseEtiqueta={etiqueta}
        claseBanco="rounded-lg border-l-4 border-[var(--ac)] bg-slate-50 px-4 py-3"
        claseLineaFirma="border-slate-400"
      />
    </>
  );
}

/* ─────────────────────────── Minimalista ─────────────────────────── */

function Minimalista({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const etiqueta = 'text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400';
  return (
    <>
      <header className="flex items-end justify-between gap-8 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-4 min-w-0">
          <Logo src={d.logo} />
          <div className="min-w-0">
            <div className="text-[19px] font-semibold tracking-tight text-slate-900 leading-tight">
              {empresa.nombre || 'Tu empresa'}
            </div>
            {d.contacto.length > 0 && (
              <div className="mt-1.5 space-y-0.5 text-slate-500 leading-snug">
                {d.contacto.map((linea) => (
                  <div key={linea}>{linea}</div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[34px] font-light tracking-tight leading-none text-[var(--ac)]">Proforma</div>
          <div className="mt-2 text-slate-600 tracking-wide tabular-nums">N.° {proforma.numero}</div>
          {empresa.ruc && <div className="text-slate-400 tabular-nums">RUC {empresa.ruc}</div>}
        </div>
      </header>

      <section className="mt-6 grid grid-cols-3 gap-6">
        <div>
          <div className={etiqueta}>Cliente</div>
          <div className="mt-1.5 font-semibold text-slate-900 leading-snug">{proforma.clienteNombre || '—'}</div>
          {proforma.clienteRuc && <div className="text-slate-500">RUC {proforma.clienteRuc}</div>}
        </div>
        <div>
          {d.atencion && (
            <>
              <div className={etiqueta}>Atención</div>
              <div className="mt-1.5 font-medium text-slate-800">{d.atencion}</div>
              {d.cargo && <div className="text-slate-500">{d.cargo}</div>}
            </>
          )}
        </div>
        <div className="text-right">
          <div className={etiqueta}>Emisión</div>
          <div className="mt-1.5 text-slate-800">{d.fechaEmision}</div>
          {d.validaHasta && <div className="text-slate-500">Válida hasta el {d.validaHasta}</div>}
          <div className="text-slate-500">Soles (PEN)</div>
        </div>
      </section>

      {d.introduccion && <TextoRico html={d.introduccion} className="mt-8 text-slate-700 leading-relaxed" />}

      <table className="mt-8 w-full border-collapse">
        <thead>
          <tr className={`${etiqueta} border-b border-slate-900`}>
            <th className="w-10 pb-2 text-left font-medium">N.°</th>
            <th className="pb-2 text-left font-medium">Descripción</th>
            <th className="w-16 pb-2 text-center font-medium">{d.colCantidad}</th>
            <th className="w-24 pb-2 text-right font-medium">{d.colPrecio}</th>
            <th className="w-28 pb-2 text-right font-medium">Importe</th>
          </tr>
        </thead>
        <tbody>
          {proforma.items.map((item, idx) => (
            <tr key={item.id} className="align-top border-b border-slate-100 break-inside-avoid">
              <td className="py-3.5 text-slate-400 tabular-nums">{String(idx + 1).padStart(2, '0')}</td>
              <td className="py-3.5 pr-4">
                <Descripcion item={item} />
              </td>
              <td className="py-3.5 text-center tabular-nums">{item.cantidad}</td>
              <td className="py-3.5 text-right tabular-nums text-slate-500">{formatNumero(item.precioUnitario)}</td>
              <td className="py-3.5 text-right tabular-nums text-slate-900">{formatNumero(totalItemProforma(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-5 flex justify-end break-inside-avoid">
        <div className="w-80 text-right">
          {d.esServicio && (
            <div className="flex justify-between text-slate-500 mb-2">
              <span className={etiqueta}>Total horas</span>
              <span className="tabular-nums">{d.totalHoras}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t-2 border-[var(--ac)] pt-2.5">
            <span className={etiqueta}>Total</span>
            <span className="text-[24px] font-light tabular-nums text-slate-900">{formatMonto(d.total)}</span>
          </div>
          {d.letras && <div className="mt-1 text-[10px] tracking-wide text-slate-400">{d.letras}</div>}
        </div>
      </section>

      <div className="grow min-h-10" />

      <Pie d={d} empresa={empresa} claseEtiqueta={etiqueta} claseBanco="" claseLineaFirma="border-slate-300" />
    </>
  );
}

/* ───────────────────────── Mecanografiado ───────────────────────── */

const MONO = "'Courier Prime', 'Courier New', Courier, monospace";

/** Iniciales de la empresa, para el círculo del logo cuando no hay imagen. */
function iniciales(nombre: string): string {
  const palabras = nombre.split(/\s+/).filter((p) => /^[\p{L}\d]/u.test(p));
  return (palabras.slice(0, 2).map((p) => p[0]).join('') || '?').toUpperCase();
}

/**
 * Estilo "máquina de escribir": título gigante en minúsculas, encabezados en letra
 * monoespaciada, tabla en recuadro sin columna de N.° y el TOTAL en una caja de borde grueso.
 */
function Mecanografiado({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const mono: CSSProperties = { fontFamily: MONO };
  const titulo = 'text-[15px] uppercase text-black';
  const tituloCondiciones =
    d.notas && d.hayBanco ? 'Condiciones y forma de pago' : d.notas ? 'Condiciones' : 'Forma de pago';
  const filas = (
    [
      ['N.° de proforma', proforma.numero],
      ['Fecha', d.fechaEmision],
      ['Válida hasta', d.validaHasta],
      ['Moneda', 'Soles'],
    ] as const
  ).filter(([, v]) => v);

  return (
    <div className="contents text-neutral-800">
      <header className="flex items-start justify-between gap-6">
        <div>
          <div
            className="h-3 w-60 opacity-40"
            style={{ backgroundImage: 'repeating-linear-gradient(-45deg, var(--ac) 0 1.5px, transparent 1.5px 6px)' }}
          />
          <h1 style={mono} className="mt-2.5 text-[48px] leading-none text-black">
            proforma
          </h1>
        </div>
        {d.op.logo &&
          (d.logo ? (
            <div className="w-20 h-20 shrink-0 rounded-full border border-neutral-300 bg-white grid place-items-center overflow-hidden">
              <img src={d.logo} alt="Logo" className="max-w-[78%] max-h-[78%] object-contain" />
            </div>
          ) : (
            <div
              style={mono}
              className="w-20 h-20 shrink-0 rounded-full bg-[var(--ac)] text-white grid place-items-center text-[26px] font-bold"
            >
              {iniciales(empresa.nombre)}
            </div>
          ))}
      </header>

      <section className="mt-7 grid grid-cols-[1fr_auto] gap-x-10">
        <div className="min-w-0">
          <div style={mono} className={titulo}>
            Enviado por
          </div>
          <div className="mt-1.5 space-y-0.5 leading-snug">
            <div className="font-semibold text-black">{empresa.nombre || 'Tu empresa'}</div>
            {empresa.ruc && <div>RUC {empresa.ruc}</div>}
            {d.contacto.map((linea) => (
              <div key={linea}>{linea}</div>
            ))}
          </div>
        </div>
        <dl className="grid grid-cols-[auto_7rem] gap-x-6 gap-y-0.5 items-baseline content-start">
          {filas.map(([k, v]) => (
            <div key={k} className="contents">
              <dt style={mono} className="text-right text-[15px] uppercase text-black">
                {k}
              </dt>
              <dd className="text-right tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-6 flex gap-16">
        <div className="min-w-0 max-w-[55%]">
          <div style={mono} className={titulo}>
            Dirigido a
          </div>
          <div className="mt-1.5 space-y-0.5 leading-snug">
            <div className="font-semibold text-black">{proforma.clienteNombre || '—'}</div>
            {proforma.clienteRuc && <div>RUC {proforma.clienteRuc}</div>}
          </div>
        </div>
        {d.atencion && (
          <div className="min-w-0">
            <div style={mono} className={titulo}>
              Atención
            </div>
            <div className="mt-1.5 space-y-0.5 leading-snug">
              <div className="text-black">{d.atencion}</div>
              {d.cargo && <div>{d.cargo}</div>}
            </div>
          </div>
        )}
      </section>

      {d.introduccion && <TextoRico html={d.introduccion} className="mt-5" />}

      <table className="mt-5 w-full table-fixed border-collapse border border-black">
        <thead>
          <tr style={mono} className="border-b border-black text-[14px] uppercase text-black align-top">
            <th className="w-20 px-3 pt-2.5 pb-2 text-left font-normal">{d.colCantidad}</th>
            <th className="px-3 pt-2.5 pb-2 text-left font-normal">Descripción</th>
            <th className="w-32 px-3 pt-2.5 pb-2 text-right font-normal">
              {d.esServicio ? 'Tarifa por hora' : 'Precio unitario'}
            </th>
            <th className="w-32 px-3 pt-2.5 pb-2 text-right font-normal">Importe</th>
          </tr>
        </thead>
        <tbody>
          {proforma.items.map((item) => (
            <tr key={item.id} className="border-b border-black align-top break-inside-avoid">
              <td className="px-3 py-2 tabular-nums">{item.cantidad}</td>
              <td className="px-3 py-2 break-words">
                <Descripcion item={item} />
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumero(item.precioUnitario)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumero(totalItemProforma(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {d.esServicio && (
        <div className="mt-3 flex justify-end gap-10 px-3">
          <span>Total horas</span>
          <span className="w-24 text-right tabular-nums">{d.totalHoras}</span>
        </div>
      )}

      <div className="mt-5 border-2 border-black px-3 py-2 flex items-baseline justify-between gap-6 break-inside-avoid">
        <span style={mono} className="text-[32px] leading-none text-black">
          TOTAL
        </span>
        <span className="text-[25px] leading-none font-bold tabular-nums text-black">{formatMonto(d.total)}</span>
      </div>
      {d.letras && <div className="mt-1.5 text-right text-[10.5px] tracking-wide">{d.letras}</div>}

      {/* Condiciones y forma de pago a la izquierda; la firma a la derecha, justo debajo del total. */}
      {(d.notas || d.hayBanco || d.op.firma) && (
        <section className="mt-4 grid grid-cols-[1fr_14rem] gap-x-10 items-start break-inside-avoid">
          <div className="min-w-0 pt-4">
            {(d.notas || d.hayBanco) && (
              <>
                <div style={mono} className={titulo}>
                  {tituloCondiciones}
                </div>
                {d.notas && <TextoRico html={d.notas} className="mt-1.5" />}
                {d.hayBanco && (
                  <div className="mt-2.5 leading-relaxed">
                    {empresa.banco && <div>{empresa.banco}</div>}
                    <div>Titular: {empresa.nombre}</div>
                    {empresa.numeroCuenta && <div className="tabular-nums">N.° de cuenta: {empresa.numeroCuenta}</div>}
                    {empresa.numeroCci && <div className="tabular-nums">CCI: {empresa.numeroCci}</div>}
                  </div>
                )}
              </>
            )}
          </div>
          {d.op.firma ? (
            <div className="text-center">
              {empresa.firma ? (
                <img src={empresa.firma} alt="Firma" className="h-20 mx-auto object-contain" />
              ) : (
                <div className="h-20" />
              )}
              <div className="border-t border-black pt-1 text-black">{empresa.nombre}</div>
              {empresa.ruc && <div>RUC {empresa.ruc}</div>}
            </div>
          ) : (
            <div />
          )}
        </section>
      )}
    </div>
  );
}

/* ───────────────────────────── Lateral ───────────────────────────── */

/**
 * Barra de color a la izquierda con todo lo tuyo (empresa, datos de la proforma y forma de
 * pago) y, a la derecha, el cliente y los ítems como lista, sin tabla.
 */
function Lateral({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const etiquetaLado = 'text-[9px] font-bold uppercase tracking-[0.18em] text-white/70';
  const etiqueta = 'text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--ac)]';
  const detalles = (
    [
      ['Fecha de emisión', d.fechaEmision],
      ['Validez', d.validez],
      ['Válida hasta', d.validaHasta],
      ['Moneda', 'Soles (PEN)'],
    ] as const
  ).filter(([, v]) => v);

  return (
    <div className="grow flex gap-8">
      <aside className="w-[15rem] shrink-0 rounded-xl bg-[var(--ac)] text-white px-5 py-6 flex flex-col gap-6">
        <div>
          {d.logo && (
            <div className="mb-4 inline-block rounded-lg bg-white p-2">
              <img src={d.logo} alt="Logo" className="max-h-14 max-w-[10rem] object-contain" />
            </div>
          )}
          <div className="text-[16px] font-bold leading-tight">{empresa.nombre || 'Tu empresa'}</div>
          {empresa.ruc && <div className="mt-1 text-white/80 tabular-nums">RUC {empresa.ruc}</div>}
          {d.contacto.length > 0 && (
            <div className="mt-3 space-y-1 text-white/80 leading-snug break-words">
              {d.contacto.map((linea) => (
                <div key={linea}>{linea}</div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/25 pt-5">
          <div className={etiquetaLado}>Proforma</div>
          <div className="mt-1.5 text-[22px] font-bold tabular-nums leading-none">N.° {proforma.numero}</div>
          <dl className="mt-4 space-y-2.5">
            {detalles.map(([k, v]) => (
              <div key={k}>
                <dt className={etiquetaLado}>{k}</dt>
                <dd className="mt-0.5 font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {d.hayBanco && (
          <div className="mt-auto border-t border-white/25 pt-5">
            <div className={etiquetaLado}>Forma de pago</div>
            <div className="mt-2 space-y-2 leading-snug">
              {empresa.banco && <div className="font-semibold">{empresa.banco}</div>}
              {empresa.numeroCuenta && (
                <div>
                  <div className="text-[10px] text-white/70">N.° de cuenta</div>
                  <div className="tabular-nums break-all">{empresa.numeroCuenta}</div>
                </div>
              )}
              {empresa.numeroCci && (
                <div>
                  <div className="text-[10px] text-white/70">CCI</div>
                  <div className="tabular-nums break-all">{empresa.numeroCci}</div>
                </div>
              )}
              <div>
                <div className="text-[10px] text-white/70">Titular</div>
                <div>{empresa.nombre}</div>
              </div>
            </div>
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col pt-2">
        <div className={etiqueta}>Propuesta económica para</div>
        <div className="mt-1.5 text-[22px] font-bold leading-tight text-slate-900">{proforma.clienteNombre || '—'}</div>
        {proforma.clienteRuc && <div className="mt-1 text-slate-500">RUC {proforma.clienteRuc}</div>}
        {d.atencion && (
          <div className="mt-0.5 text-slate-600">
            Atención: <span className="font-medium text-slate-800">{d.atencion}</span>
            {d.cargo && <span className="text-slate-500"> · {d.cargo}</span>}
          </div>
        )}

        {d.introduccion && <TextoRico html={d.introduccion} className="mt-6 text-slate-700 leading-relaxed" />}

        <div className="mt-7 flex items-end justify-between border-b-2 border-slate-900 pb-1.5">
          <span className={etiqueta}>Detalle</span>
          <span className={etiqueta}>Importe</span>
        </div>
        <ol>
          {proforma.items.map((item, idx) => (
            <li key={item.id} className="flex gap-3 py-3 border-b border-dashed border-slate-300 break-inside-avoid">
              <span className="mt-px w-6 h-6 shrink-0 rounded-full bg-[var(--ac-suave)] text-[var(--ac)] text-[10px] font-bold grid place-items-center tabular-nums">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <Descripcion item={item} />
              </div>
              <div className="w-32 shrink-0 text-right">
                <div className="font-semibold text-slate-900 tabular-nums">{formatMonto(totalItemProforma(item))}</div>
                <div className="mt-0.5 text-[10.5px] text-slate-500 tabular-nums">
                  {item.cantidad} {d.esServicio ? 'h' : 'und.'} × {formatNumero(item.precioUnitario)}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 ml-auto w-72 break-inside-avoid">
          {d.esServicio && (
            <div className="flex justify-between px-4 mb-1.5 text-slate-500">
              <span>Total horas</span>
              <span className="tabular-nums">{d.totalHoras}</span>
            </div>
          )}
          <div className="rounded-xl bg-[var(--ac)] text-white px-4 py-3 flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">Total</span>
            <span className="text-[22px] font-bold tabular-nums">{formatMonto(d.total)}</span>
          </div>
          {d.letras && <div className="mt-1.5 px-1 text-right text-[10px] text-slate-500">{d.letras}</div>}
        </div>

        <div className="grow min-h-8" />

        {(d.notas || d.op.firma) && (
          <div className="grid grid-cols-[1fr_13rem] gap-x-8 items-end break-inside-avoid">
            <div className="min-w-0">
              {d.notas && (
                <>
                  <div className={`${etiqueta} mb-1.5`}>Términos y condiciones</div>
                  <TextoRico html={d.notas} className="text-slate-600" />
                </>
              )}
            </div>
            {d.op.firma ? <BloqueFirma empresa={empresa} claseLinea="border-slate-400" /> : <div />}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────── Carta ───────────────────────────── */

/** "03 de Diciembre del 2026", como en las cartas a las entidades. */
function fechaDeCarta(iso: string): string {
  const [anio, mes, dia] = iso.split('-');
  const nombreMes = MESES[Number(mes) - 1] ?? '';
  return `${dia} de ${nombreMes.charAt(0).toUpperCase()}${nombreMes.slice(1)} del ${anio}`;
}

/** Cantidades enteras de una cifra con cero adelante ("01"), como en los cuadros de las cotizaciones. */
function cantidadDeCarta(n: number): string {
  return Number.isInteger(n) && n >= 0 && n < 10 ? String(n).padStart(2, '0') : String(n);
}

/** Unidad de medida del ítem: la que escribiste o, si no, SERVICIO / HORAS / UNIDAD según el caso. */
function unidadDe(item: ItemProforma, esServicio: boolean): string {
  if (item.unidad?.trim()) return item.unidad.trim().toUpperCase();
  if (/^servicio/i.test(item.descripcion.trim())) return 'SERVICIO';
  return esServicio ? 'HORAS' : 'UNIDAD';
}

/**
 * Carta de cotización dirigida a una entidad (como se entrega en mesa de partes): nombre del año, lugar y
 * fecha, N.° de carta, SEÑORES / ATENCIÓN / ASUNTO / REF., la presentación, el cuadro con su TOTAL, el monto
 * en letras, los datos del postor y la firma con DNI y RUC. Siempre en blanco y negro.
 */
function Carta({ proforma, empresa, d }: { proforma: Proforma; empresa: DatosEmpresa; d: Datos }) {
  const c = proforma.carta;
  // El precio unitario solo hace falta si algún ítem tiene más (o menos) de una unidad.
  const conPrecio = proforma.items.some((it) => it.cantidad !== 1);
  const celda = 'border border-black px-2 py-2';
  const destinatario = (
    [
      ['SEÑORES', proforma.clienteNombre.toUpperCase()],
      ['ATENCIÓN', [d.atencion, d.cargo].filter(Boolean).join(' – ').toUpperCase()],
      ['ASUNTO', c.asunto.toUpperCase()],
    ] as const
  ).filter(([, v]) => v);
  const igv = c.igv === 'sin' ? ', sin IGV' : c.igv === 'incluido' ? ', incluido IGV' : '';
  const plazo = /bien|producto|adquisici|compra/i.test(c.asunto) ? 'PLAZO DE ENTREGA' : 'PLAZO DE EJECUCIÓN';
  const postor = (
    [
      ['RUC N°', empresa.ruc],
      ['DIRECCIÓN', d.op.contactoEmisor ? empresa.direccion : ''],
      ['CELULAR', d.op.contactoEmisor ? empresa.celular || empresa.telefono : ''],
      [plazo, c.plazo.toUpperCase()],
      ['VALIDEZ DE LA OFERTA', d.validez.toUpperCase()],
      ['EMAIL', d.op.contactoEmisor ? empresa.email : ''],
      ['BANCO', d.hayBanco ? empresa.banco : ''],
      ['N° DE CUENTA', d.hayBanco ? empresa.numeroCuenta : ''],
      ['CCI', d.hayBanco ? empresa.numeroCci : ''],
    ] as const
  ).filter(([, v]) => v);

  return (
    <div className="contents text-[12px] leading-[1.55] text-black">
      {(d.logo || c.nombreAnio) && (
        <div className="relative flex min-h-[1.5rem] items-start justify-center">
          {d.logo && <img src={d.logo} alt="Logo" className="absolute left-0 top-0 max-h-12 max-w-[7rem] object-contain" />}
          {c.nombreAnio && <p className="px-28 text-center italic text-neutral-500">“{c.nombreAnio}”</p>}
        </div>
      )}

      <p className="mt-7 text-right">{[c.lugar, fechaDeCarta(proforma.fecha)].filter(Boolean).join(', ')}</p>
      <p className="mt-3 font-bold underline underline-offset-2">CARTA N° {proforma.numero}</p>

      <div className="mt-6 space-y-2.5 font-bold">
        {destinatario.map(([k, v]) => (
          <div key={k} className="flex">
            <span className="w-36 shrink-0">{k}</span>
            <span className="w-8 shrink-0">:</span>
            <span className="min-w-0">{v}</span>
          </div>
        ))}
        {c.referencia && (
          <div className="flex border-b border-black pb-0.5">
            <span className="w-36 shrink-0">REF.</span>
            <span className="w-8 shrink-0">:</span>
            <span className="min-w-0">{c.referencia}</span>
          </div>
        )}
      </div>

      {d.introduccion && <TextoRico html={d.introduccion} className="mt-6" />}

      <table className="mt-3 w-full table-fixed border-collapse text-[11px]">
        <colgroup>
          <col style={{ width: '2.75rem' }} />
          <col style={{ width: '5.75rem' }} />
          <col />
          <col style={{ width: '3.75rem' }} />
          {conPrecio && <col style={{ width: '6.5rem' }} />}
          <col style={{ width: '7.5rem' }} />
        </colgroup>
        <thead>
          <tr className="text-[9.5px] uppercase tracking-wide align-top">
            <th className="border border-black px-1 py-1.5 font-bold">Item</th>
            <th className="border border-black px-1 py-1.5 font-normal">Unidad de medida</th>
            <th className="border border-black px-1 py-1.5 font-normal">Descripción</th>
            <th className="border border-black px-1 py-1.5 font-bold">{d.colCantidad}</th>
            {conPrecio && <th className="border border-black px-1 py-1.5 font-bold">{d.colPrecio}</th>}
            <th className="border border-black px-1 py-1.5 font-bold">Parcial</th>
          </tr>
        </thead>
        <tbody>
          {proforma.items.map((item, idx) => {
            const { titulo, detalle } = partesDescripcion(item.descripcion);
            return (
              <tr key={item.id} className="break-inside-avoid">
                <td className={`${celda} text-center font-bold`}>{idx + 1}</td>
                <td className={`${celda} px-1 text-center`}>{unidadDe(item, d.esServicio)}</td>
                <td className={`${celda} text-justify break-words`}>
                  <div>{titulo}</div>
                  {detalle && <div className="mt-1 whitespace-pre-line text-[10.5px] text-neutral-600">{detalle}</div>}
                </td>
                <td className={`${celda} text-center tabular-nums`}>{cantidadDeCarta(item.cantidad)}</td>
                {conPrecio && <td className={`${celda} text-right tabular-nums`}>S/ {formatNumero(item.precioUnitario)}</td>}
                <td className={`${celda} text-right tabular-nums`}>S/ {formatNumero(totalItemProforma(item))}</td>
              </tr>
            );
          })}
          <tr className="font-bold break-inside-avoid">
            <td colSpan={conPrecio ? 5 : 4} className="border border-black py-1.5 text-center">
              TOTAL
            </td>
            <td className="border border-black px-2 py-1.5 text-right tabular-nums">S/ {formatNumero(d.total)}</td>
          </tr>
        </tbody>
      </table>

      {d.op.montoEnLetras && (
        <p className="mt-5 font-bold">
          Son: {montoEnLetrasFrase(d.total)}
          {igv}.
        </p>
      )}

      {d.notas && <TextoRico html={d.notas} className="mt-4" />}

      {postor.length > 0 && (
        <div className="mt-4 break-inside-avoid">
          <p>Datos del Postor:</p>
          <ul className="mt-2 ml-5">
            {postor.map(([k, v]) => (
              <li key={k} className="grid grid-cols-[1.5rem_11rem_1fr]">
                <span>-</span>
                <span>{k}</span>
                <span className="min-w-0 break-words">
                  :{' '}
                  <span className={k === 'EMAIL' ? 'text-blue-700 underline' : ''}>{v}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="break-inside-avoid">
        <p className="mt-5">Sin otro particular, me suscribo ante Ud.</p>
        <p className="mt-3">Atentamente,</p>
        <div className="mx-auto mt-1 w-64 text-center leading-snug">
          {d.op.firma && empresa.firma ? (
            <img src={empresa.firma} alt="Firma" className="mx-auto -mb-2 h-20 object-contain mix-blend-multiply" />
          ) : (
            <div className="h-16" />
          )}
          <div className="border-t border-dotted border-black pt-1 font-bold uppercase">
            {empresa.representante || empresa.nombre}
          </div>
          {empresa.dni && <div className="text-[11px]">DNI N.° {empresa.dni}</div>}
          {empresa.ruc && <div className="text-[11px]">RUC N° {empresa.ruc}</div>}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────── */

export function ProformaDocumento({ proforma, datosEmpresa }: { proforma: Proforma; datosEmpresa: DatosEmpresa }) {
  const d = datosDocumento(proforma, datosEmpresa);
  const acento = proforma.colorAcento || '#2563eb';
  const estilo = {
    fontFamily: fuenteCss(proforma.fuente),
    '--ac': acento,
    '--ac-suave': tinte(acento, 0.08),
    '--ac-medio': tinte(acento, 0.2),
  } as CSSProperties;

  let contenido: ReactNode;
  if (proforma.diseno === 'moderno') contenido = <Moderno proforma={proforma} empresa={datosEmpresa} d={d} />;
  else if (proforma.diseno === 'minimalista') contenido = <Minimalista proforma={proforma} empresa={datosEmpresa} d={d} />;
  else if (proforma.diseno === 'mecanografiado')
    contenido = <Mecanografiado proforma={proforma} empresa={datosEmpresa} d={d} />;
  else if (proforma.diseno === 'lateral') contenido = <Lateral proforma={proforma} empresa={datosEmpresa} d={d} />;
  else if (proforma.diseno === 'carta') contenido = <Carta proforma={proforma} empresa={datosEmpresa} d={d} />;
  else contenido = <Clasico proforma={proforma} empresa={datosEmpresa} d={d} />;

  return (
    <div
      style={estilo}
      className="proforma-sheet bg-white rounded-xl shadow-xl print:rounded-none print:shadow-none border border-slate-200 print:border-0 p-10 print:p-0 flex flex-col text-[11.5px] leading-normal text-slate-700"
    >
      {contenido}
    </div>
  );
}
