import { useState } from 'react';
import type { DatosEmpresa } from '../../types';

export type DatosBancarios = Pick<DatosEmpresa, 'banco' | 'numeroCuenta' | 'numeroCci'>;

const inputClase =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

/**
 * Aviso con los campos para cargar la cuenta de una empresa que no tiene datos bancarios, sin salir del
 * formulario: al guardar quedan en la empresa ("Mis empresas") y el documento los muestra enseguida.
 * Va dentro de otro formulario, así que no usa <form>: Enter guarda estos datos en vez de enviar el de afuera.
 */
export function DatosBancariosRapidos({
  empresa,
  onGuardar,
}: {
  empresa: DatosEmpresa;
  onGuardar: (datos: DatosBancarios) => void;
}) {
  const [banco, setBanco] = useState('');
  const [numeroCuenta, setNumeroCuenta] = useState('');
  const [numeroCci, setNumeroCci] = useState('');
  const vacio = !banco.trim() && !numeroCuenta.trim() && !numeroCci.trim();

  function guardar() {
    if (vacio) return;
    onGuardar({ banco: banco.trim(), numeroCuenta: numeroCuenta.trim(), numeroCci: numeroCci.trim() });
  }

  function alPresionar(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      guardar();
    }
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
      <p className="text-xs text-amber-800">
        <b>{empresa.nombre || 'Esta empresa'}</b> no tiene datos bancarios cargados, por eso no salen. Cárgalos aquí y
        quedan guardados en "Mis empresas":
      </p>
      <div className="mt-2 grid grid-cols-[7rem_1fr_1fr_auto] items-end gap-2">
        <label className="block">
          <span className="block text-[11px] font-medium text-slate-500 mb-0.5">Banco</span>
          <input
            value={banco}
            onChange={(e) => setBanco(e.target.value)}
            onKeyDown={alPresionar}
            placeholder="BCP"
            className={inputClase}
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-medium text-slate-500 mb-0.5">N.° de cuenta</span>
          <input
            value={numeroCuenta}
            onChange={(e) => setNumeroCuenta(e.target.value)}
            onKeyDown={alPresionar}
            className={inputClase}
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-medium text-slate-500 mb-0.5">CCI</span>
          <input
            value={numeroCci}
            onChange={(e) => setNumeroCci(e.target.value)}
            onKeyDown={alPresionar}
            placeholder="20 dígitos"
            className={inputClase}
          />
        </label>
        <button
          type="button"
          onClick={guardar}
          disabled={vacio}
          className="px-3 py-1.5 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Guardar
        </button>
      </div>
    </div>
  );
}
