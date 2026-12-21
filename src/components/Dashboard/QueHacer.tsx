import type { AccionPaso, Paso } from '../../lib/regla';

const MARCA: Record<Paso['tono'], { icono: string; clase: string }> = {
  urgente: { icono: '!', clase: 'bg-rose-600 text-white' },
  aviso: { icono: '!', clase: 'bg-amber-400 text-amber-950' },
  info: { icono: '→', clase: 'bg-slate-200 text-slate-700' },
  bien: { icono: '✓', clase: 'bg-emerald-600 text-white' },
};

/** Los pasos del mes, en orden: qué cobrar, qué pagar primero y cuánto apartar. */
export function QueHacer({ pasos, onAccion }: { pasos: Paso[]; onAccion: (paso: Paso, accion: AccionPaso) => void }) {
  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <h3 className="font-semibold text-slate-800">Qué hacer ahora</h3>
      {pasos.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">Todo al día. No tienes pagos cerca ni nada pendiente.</p>
      ) : (
        <ol className="mt-1 divide-y divide-slate-100">
          {pasos.map((paso) => (
            <li key={paso.id} className="flex gap-3 py-3">
              <span
                aria-hidden
                className={`mt-0.5 w-6 h-6 shrink-0 grid place-items-center rounded-full text-xs font-bold ${MARCA[paso.tono].clase}`}
              >
                {MARCA[paso.tono].icono}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-800">{paso.titulo}</div>
                <div className={`text-sm ${paso.tono === 'urgente' ? 'text-rose-700' : 'text-slate-500'}`}>
                  {paso.detalle}
                </div>
                {paso.accion && (
                  <button
                    onClick={() => onAccion(paso, paso.accion!)}
                    className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {paso.accion.etiqueta}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
