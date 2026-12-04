import type { DisenoProforma, FuenteProforma } from '../../types';
import { COLORES_ACENTO, DISENOS_PROFORMA, FUENTES_PROFORMA, fuenteCss, usaColor } from '../../lib/proformaDiseno';

const inputClase =
  'w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

const caja = 'h-16 rounded bg-white border border-slate-200 p-1.5';

/** Boceto en miniatura de cada diseño, para elegirlo a simple vista. */
export function MiniaturaDiseno({ diseno, color }: { diseno: DisenoProforma; color: string }) {
  if (diseno === 'moderno') {
    return (
      <div className={`${caja} flex flex-col gap-1`}>
        <div className="h-1 rounded-full" style={{ backgroundColor: color }} />
        <div className="flex justify-between items-start">
          <div className="h-1.5 w-9 rounded bg-slate-700" />
          <div className="h-2 w-8 rounded-sm" style={{ backgroundColor: color }} />
        </div>
        <div className="flex gap-1">
          <div className="h-2.5 grow rounded-sm opacity-20" style={{ backgroundColor: color }} />
          <div className="h-2.5 w-5 rounded-sm border border-slate-300" />
        </div>
        <div className="h-1.5 rounded-sm" style={{ backgroundColor: color }} />
        <div className="ml-auto h-2 w-7 rounded-sm" style={{ backgroundColor: color }} />
      </div>
    );
  }
  if (diseno === 'minimalista') {
    return (
      <div className={`${caja} flex flex-col gap-1`}>
        <div className="flex justify-between items-end pb-1 border-b border-slate-200">
          <div className="h-1.5 w-8 rounded bg-slate-500" />
          <div className="h-2 w-9 rounded-sm opacity-60" style={{ backgroundColor: color }} />
        </div>
        <div className="mt-1 border-b border-slate-800" />
        <div className="border-b border-slate-200 h-1.5" />
        <div className="border-b border-slate-200 h-1.5" />
        <div className="ml-auto w-8 border-t-2" style={{ borderColor: color }} />
      </div>
    );
  }
  if (diseno === 'mecanografiado') {
    return (
      <div className={`${caja} flex flex-col gap-1`}>
        <div className="flex justify-between items-start">
          <div>
            <div
              className="h-1 w-9"
              style={{ backgroundImage: `repeating-linear-gradient(-45deg, ${color} 0 1px, transparent 1px 3px)` }}
            />
            <div className="mt-0.5 h-2 w-11 bg-slate-800" />
          </div>
          <div className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: color }} />
        </div>
        <div className="grow border border-slate-800">
          <div className="h-1.5 border-b border-slate-800" />
          <div className="h-1.5 border-b border-slate-800" />
        </div>
        <div className="h-2.5 border-2 border-slate-800" />
      </div>
    );
  }
  if (diseno === 'carta') {
    return (
      <div className={`${caja} flex flex-col gap-[3px]`}>
        <div className="mx-auto h-0.5 w-10 bg-slate-300" />
        <div className="ml-auto h-0.5 w-8 bg-slate-500" />
        <div className="h-1 w-9 bg-slate-800" />
        <div className="h-0.5 w-12 bg-slate-500" />
        <div className="h-0.5 w-10 bg-slate-500" />
        <div className="grow border border-slate-800">
          <div className="h-1 border-b border-slate-800" />
        </div>
        <div className="mx-auto h-0.5 w-8 border-t border-dotted border-slate-800" />
      </div>
    );
  }
  if (diseno === 'lateral') {
    return (
      <div className={`${caja} flex gap-1.5`}>
        <div className="w-5 shrink-0 rounded-sm p-0.5 flex flex-col gap-0.5" style={{ backgroundColor: color }}>
          <div className="h-1 w-3 rounded-sm bg-white/90" />
          <div className="h-0.5 w-3.5 bg-white/60" />
          <div className="h-0.5 w-2.5 bg-white/60" />
          <div className="mt-auto h-0.5 w-3 bg-white/60" />
        </div>
        <div className="flex-1 flex flex-col gap-1">
          <div className="h-1.5 w-10 rounded bg-slate-700" />
          <div className="h-1.5 border-b border-dotted border-slate-400" />
          <div className="h-1.5 border-b border-dotted border-slate-400" />
          <div className="mt-auto ml-auto h-2.5 w-9 rounded-sm opacity-25" style={{ backgroundColor: color }} />
        </div>
      </div>
    );
  }
  return (
    <div className={`${caja} flex flex-col gap-1`}>
      <div className="flex justify-between">
        <div className="h-1.5 w-8 bg-black" />
        <div className="h-2.5 w-6 border border-black bg-neutral-200" />
      </div>
      <div className="grow border border-black">
        <div className="h-1.5 bg-black" />
      </div>
    </div>
  );
}

type EtiquetasDiseno = Partial<Record<DisenoProforma, { texto: string; propio?: boolean }>>;

/** Para cada diseño, de qué empresas es modelo; el de la empresa `propiaId` va resaltado. */
export function etiquetasDeModelos(
  modelos: { id: string; nombre: string; diseno: DisenoProforma }[],
  propiaId: string,
): EtiquetasDiseno {
  const etiquetas: EtiquetasDiseno = {};
  for (const d of DISENOS_PROFORMA) {
    const duenos = modelos.filter((m) => m.diseno === d.valor);
    if (duenos.length === 0) continue;
    const propia = duenos.find((m) => m.id === propiaId);
    const otras = duenos.filter((m) => m.id !== propiaId).map((m) => m.nombre || 'otra empresa');
    etiquetas[d.valor] = propia
      ? { texto: `Modelo de ${[propia.nombre || 'esta empresa', ...otras].join(', ')}`, propio: true }
      : { texto: `Modelo de ${otras.join(', ')}` };
  }
  return etiquetas;
}

/** Muestras de color de acento, más "+" para elegir cualquier otro. */
export function SelectorColor({ valor, onChange }: { valor: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {COLORES_ACENTO.map((c) => (
        <button
          type="button"
          key={c.valor}
          title={c.etiqueta}
          aria-label={c.etiqueta}
          onClick={() => onChange(c.valor)}
          className={`w-7 h-7 rounded-full transition ${
            valor === c.valor ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : 'hover:scale-110'
          }`}
          style={{ backgroundColor: c.valor }}
        />
      ))}
      <label
        title="Otro color"
        className="w-7 h-7 rounded-full border border-dashed border-slate-400 grid place-items-center text-slate-500 text-sm cursor-pointer overflow-hidden relative"
      >
        +
        <input
          type="color"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </label>
    </div>
  );
}

/** Elección de diseño, tipo de letra y color de la proforma (en el formulario de la proforma y en el de cada empresa). */
export function SelectorDiseno({
  diseno,
  onDiseno,
  fuente,
  onFuente,
  colorAcento,
  onColorAcento,
  muestra,
  etiquetas,
}: {
  diseno: DisenoProforma;
  onDiseno: (d: DisenoProforma) => void;
  fuente: FuenteProforma;
  onFuente: (f: FuenteProforma) => void;
  colorAcento: string;
  onColorAcento: (c: string) => void;
  /** Texto de ejemplo bajo el selector de letra. */
  muestra: string;
  /** De qué empresa es modelo cada diseño; `propio` resalta el de la empresa elegida. */
  etiquetas?: EtiquetasDiseno;
}) {
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-2">
        {DISENOS_PROFORMA.map((d) => {
          const etiqueta = etiquetas?.[d.valor];
          return (
            <button
              type="button"
              key={d.valor}
              onClick={() => onDiseno(d.valor)}
              className={`text-left px-2.5 py-2 rounded-lg border transition ${
                diseno === d.valor ? 'border-brand-600 ring-2 ring-brand-500 bg-brand-50' : 'border-slate-300 hover:bg-slate-50'
              }`}
            >
              <MiniaturaDiseno diseno={d.valor} color={colorAcento} />
              <div className="text-sm font-medium text-slate-800 mt-2">{d.etiqueta}</div>
              <div className="text-xs text-slate-500 leading-snug">{d.descripcion}</div>
              {etiqueta && (
                <div
                  title={etiqueta.texto}
                  className={`mt-1.5 truncate text-[11px] leading-tight ${
                    etiqueta.propio ? 'font-semibold text-brand-700' : 'text-slate-400'
                  }`}
                >
                  {etiqueta.propio ? '★ ' : ''}
                  {etiqueta.texto}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4">
        <div>
          <p className="text-sm font-medium text-slate-700 mb-1">Tipo de letra</p>
          <select
            value={fuente}
            onChange={(e) => onFuente(e.target.value as FuenteProforma)}
            className={inputClase}
            style={{ fontFamily: fuenteCss(fuente) }}
          >
            {FUENTES_PROFORMA.map((f) => (
              <option key={f.valor} value={f.valor} style={{ fontFamily: f.css }}>
                {f.etiqueta}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1 truncate" style={{ fontFamily: fuenteCss(fuente) }}>
            {muestra}
          </p>
          {diseno === 'mecanografiado' && (
            <p className="text-xs text-slate-400 mt-0.5">Los títulos van siempre en letra de máquina de escribir.</p>
          )}
        </div>
        <div>
          <p className="text-sm font-medium text-slate-700 mb-1">Color</p>
          {!usaColor(diseno) ? (
            <p className="text-xs text-slate-400 mt-2">
              El diseño {diseno === 'carta' ? 'carta' : 'clásico'} es siempre en blanco y negro.
            </p>
          ) : (
            <SelectorColor valor={colorAcento} onChange={onColorAcento} />
          )}
        </div>
      </div>
    </>
  );
}
