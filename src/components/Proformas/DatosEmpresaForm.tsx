import { useState } from 'react';
import type { DatosEmpresa, DisenoProforma, EstiloProforma, FuenteProforma } from '../../types';
import { Modal } from '../common/Modal';
import { todayIso } from '../../lib/monthUtils';
import { nombreDiseno, proformaDeEjemplo, textosPara } from '../../lib/proformaDiseno';
import { ProformaPreview } from './ProformaPreview';
import { SelectorDiseno, etiquetasDeModelos } from './SelectorDiseno';

const inputClase =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

/** Lee un archivo de imagen y lo devuelve como data URL PNG, redimensionado para no guardar imágenes gigantes en la cuenta. */
export function redimensionarImagen(file: File, maxAncho: number, maxAlto: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, maxAncho / img.width, maxAlto / img.height);
        const ancho = Math.round(img.width * escala);
        const alto = Math.round(img.height * escala);
        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, ancho, alto);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.src = lector.result as string;
    };
    lector.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(file);
  });
}

/** Subir / cambiar / quitar una imagen (logo o firma), con vista previa. */
export function CampoImagen({
  titulo,
  ayuda,
  nombre,
  valor,
  onChange,
  maxAncho,
  maxAlto,
}: {
  titulo: string;
  ayuda: string;
  /** "logo" o "firma", para los textos de los botones. */
  nombre: string;
  valor: string;
  onChange: (dataUrl: string) => void;
  maxAncho: number;
  maxAlto: number;
}) {
  const [error, setError] = useState<string | null>(null);

  async function handleArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setError(null);
      onChange(await redimensionarImagen(file, maxAncho, maxAlto));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  }

  return (
    <div className="border-t border-slate-100 pt-4">
      <p className="text-sm font-medium text-slate-700 mb-1">{titulo}</p>
      <p className="text-xs text-slate-400 mb-2">{ayuda}</p>
      {valor && (
        <div className="mb-2 inline-block border border-slate-200 rounded-lg p-2 bg-slate-50">
          <img src={valor} alt={nombre} className="h-16 object-contain" />
        </div>
      )}
      <div className="flex items-center gap-3">
        <label className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer">
          {valor ? `Cambiar ${nombre}` : `Subir ${nombre}`}
          <input type="file" accept="image/*" onChange={handleArchivo} className="hidden" />
        </label>
        {valor && (
          <button type="button" onClick={() => onChange('')} className="text-xs font-medium text-rose-600 hover:underline">
            Quitar {nombre}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
    </div>
  );
}

export function DatosEmpresaForm({
  initial,
  estiloInicial,
  otras,
  onSubmit,
  onClose,
}: {
  initial: DatosEmpresa;
  /** Diseño de proforma con que arranca el selector (el guardado, o el que se usaría hoy). */
  estiloInicial: EstiloProforma;
  /** Las demás empresas y su diseño, para avisar si dos quedan iguales. */
  otras: { nombre: string; estilo: EstiloProforma }[];
  onSubmit: (input: DatosEmpresa) => void;
  onClose: () => void;
}) {
  const [nombre, setNombre] = useState(initial.nombre);
  const [ruc, setRuc] = useState(initial.ruc);
  const [direccion, setDireccion] = useState(initial.direccion);
  const [telefono, setTelefono] = useState(initial.telefono);
  const [celular, setCelular] = useState(initial.celular);
  const [email, setEmail] = useState(initial.email);
  const [banco, setBanco] = useState(initial.banco);
  const [numeroCuenta, setNumeroCuenta] = useState(initial.numeroCuenta);
  const [numeroCci, setNumeroCci] = useState(initial.numeroCci);
  const [firma, setFirma] = useState(initial.firma);
  const [logo, setLogo] = useState(initial.logo);
  const [representante, setRepresentante] = useState(initial.representante);
  const [dni, setDni] = useState(initial.dni);
  const [domicilio, setDomicilio] = useState(initial.domicilio);
  const [huella, setHuella] = useState(initial.huella);
  const [diseno, setDiseno] = useState<DisenoProforma>(estiloInicial.diseno);
  const [fuente, setFuente] = useState<FuenteProforma>(estiloInicial.fuente);
  const [colorAcento, setColorAcento] = useState(estiloInicial.colorAcento);
  const [viendoEjemplo, setViendoEjemplo] = useState(false);
  // Las secciones y los textos del predeterminado se eligen desde una proforma ("Usar este diseño como predeterminado").
  // Pasar a (o dejar) el diseño Carta cambia también la presentación y la nota por las propias de cada tipo.
  const estilo: EstiloProforma = { ...estiloInicial, diseno, fuente, colorAcento, ...textosPara(diseno, estiloInicial) };
  const mismoDiseno = otras.filter((o) => o.estilo.diseno === diseno).map((o) => o.nombre || 'otra empresa');

  function armarEmpresa(): DatosEmpresa {
    return {
      id: initial.id,
      nombre: nombre.trim(),
      ruc: ruc.trim(),
      direccion: direccion.trim(),
      telefono: telefono.trim(),
      celular: celular.trim(),
      email: email.trim(),
      banco: banco.trim(),
      numeroCuenta: numeroCuenta.trim(),
      numeroCci: numeroCci.trim(),
      firma,
      logo,
      representante: representante.trim(),
      dni: dni.trim(),
      domicilio: domicilio.trim(),
      huella,
      estiloProforma: estilo,
      estiloSolicitud: initial.estiloSolicitud ?? null,
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit(armarEmpresa());
    onClose();
  }

  return (
    <Modal title={initial.id ? `Editar ${initial.nombre || "empresa"}` : "Nueva empresa"} onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-400">
          Aparecen como remitente en el encabezado de cada proforma y en la sección de forma de pago.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre / Razón social</label>
            <input required value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputClase} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">RUC</label>
            <input value={ruc} onChange={(e) => setRuc(e.target.value)} className={inputClase} />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Dirección</label>
          <input value={direccion} onChange={(e) => setDireccion(e.target.value)} className={inputClase} />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
            <input value={telefono} onChange={(e) => setTelefono(e.target.value)} className={inputClase} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Celular / RPM</label>
            <input value={celular} onChange={(e) => setCelular(e.target.value)} className={inputClase} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Correo</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClase} />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <p className="text-sm font-medium text-slate-700 mb-1">Declarante (para documentos de cotización)</p>
          <p className="text-xs text-slate-400 mb-2">
            Quien firma las declaraciones juradas y cartas, tal como debe aparecer. Si lo dejas vacío se usa el nombre de
            arriba.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-500 mb-1">Nombre de quien firma</label>
              <input
                value={representante}
                onChange={(e) => setRepresentante(e.target.value)}
                placeholder="RIVALDO OROCHE VASQUEZ"
                className={inputClase}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">DNI</label>
              <input value={dni} onChange={(e) => setDni(e.target.value)} className={inputClase} />
            </div>
          </div>
          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-500 mb-1">Domicilio (si es distinto de la dirección)</label>
            <input
              value={domicilio}
              onChange={(e) => setDomicilio(e.target.value)}
              placeholder="Jirón Alejandro Toledo"
              className={inputClase}
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <p className="text-sm font-medium text-slate-700 mb-2">Cuenta para pagos (opcional)</p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Banco</label>
              <input value={banco} onChange={(e) => setBanco(e.target.value)} placeholder="BBVA" className={inputClase} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nro. de cuenta</label>
              <input value={numeroCuenta} onChange={(e) => setNumeroCuenta(e.target.value)} className={inputClase} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">CCI</label>
              <input value={numeroCci} onChange={(e) => setNumeroCci(e.target.value)} className={inputClase} />
            </div>
          </div>
        </div>

        <CampoImagen
          titulo="Logo (opcional)"
          ayuda="Va en el encabezado de la proforma, junto a tu nombre. Idealmente con fondo blanco o transparente."
          nombre="logo"
          valor={logo}
          onChange={setLogo}
          maxAncho={600}
          maxAlto={240}
        />

        <CampoImagen
          titulo="Firma (opcional)"
          ayuda="Se muestra arriba de tu nombre, al final de cada proforma. Sube una foto o escaneo de tu firma, idealmente con fondo blanco o transparente."
          nombre="firma"
          valor={firma}
          onChange={setFirma}
          maxAncho={480}
          maxAlto={200}
        />

        <CampoImagen
          titulo="Huella digital (opcional)"
          ayuda="Foto o escaneo de tu huella del índice derecho. Va en las declaraciones juradas que la piden."
          nombre="huella"
          valor={huella}
          onChange={setHuella}
          maxAncho={300}
          maxAlto={380}
        />

        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <p className="text-sm font-medium text-slate-700">Modelo de proforma de esta empresa</p>
              <p className="text-xs text-slate-400">
                Cada proforma de esta empresa sale con este modelo, distinto al de tus otras empresas. Igual puedes cambiarlo
                en una proforma puntual.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViendoEjemplo(true)}
              className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
            >
              Ver ejemplo
            </button>
          </div>
          <SelectorDiseno
            diseno={diseno}
            onDiseno={setDiseno}
            fuente={fuente}
            onFuente={setFuente}
            colorAcento={colorAcento}
            onColorAcento={setColorAcento}
            muestra={`${nombre || 'Tu empresa'} · Proforma N.° 001 · S/ 5,500.00`}
            etiquetas={etiquetasDeModelos(
              otras.map((o, i) => ({ id: `otra-${i}`, nombre: o.nombre, diseno: o.estilo.diseno })),
              '',
            )}
          />
          {mismoDiseno.length > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mt-3">
              {mismoDiseno.join(', ')} también usa el diseño {nombreDiseno(diseno)}. Elige otro si quieres que las
              proformas de cada empresa se distingan a simple vista.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700"
          >
            Guardar
          </button>
        </div>
      </form>

      {viendoEjemplo && (
        <ProformaPreview
          proforma={proformaDeEjemplo(estilo, initial.id, todayIso())}
          datosEmpresa={armarEmpresa()}
          textoCerrar="Volver"
          onClose={() => setViendoEjemplo(false)}
        />
      )}
    </Modal>
  );
}
