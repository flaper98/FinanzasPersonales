import { useState } from 'react';
import type {
  Cliente,
  DatosEmpresa,
  DisenoProforma,
  EstiloProforma,
  FuenteProforma,
  ItemProforma,
  NewProformaInput,
  OpcionesProforma,
  Proforma,
  TipoProforma,
} from '../../types';
import { Modal } from '../common/Modal';
import { EditorTexto } from '../common/EditorTexto';
import { totalItemProforma, totalProforma } from '../../lib/calculations';
import { newId } from '../../lib/id';
import { todayIso } from '../../lib/monthUtils';
import { htmlVacio, sanitizarHtml } from '../../lib/html';
import { OPCIONES_PROFORMA_ETIQUETAS, estiloDeProforma, fuenteCss, nombreDiseno } from '../../lib/proformaDiseno';
import { ProformaPreview } from './ProformaPreview';
import { SelectorDiseno } from './SelectorDiseno';
import { CampoCliente } from '../Clientes/CampoCliente';
import { DATOS_EMPRESA_VACIOS } from '../../context/FinanceContext';

const inputClase =
  'w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

/** Bloque con un check en el título que decide si el texto va en la proforma; si no va, se oculta el editor. */
function SeccionTexto({
  titulo,
  ayuda,
  activo,
  onActivo,
  children,
}: {
  titulo: string;
  ayuda: string;
  activo: boolean;
  onActivo: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-slate-100 pt-4">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={activo}
          onChange={(e) => onActivo(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
        />
        <span className="text-sm font-medium text-slate-700">{titulo}</span>
      </label>
      {activo ? (
        <>
          <p className="text-xs text-slate-400 mt-0.5 mb-2 ml-6">{ayuda}</p>
          {children}
        </>
      ) : (
        <p className="text-xs text-slate-400 mt-0.5 ml-6">No se incluye en la proforma.</p>
      )}
    </div>
  );
}

function itemVacio(): ItemProforma {
  return { id: newId(), descripcion: '', cantidad: 1, precioUnitario: 0 };
}

export function ProformaForm({
  initial,
  numeroSugerido,
  empresaInicial,
  estiloDe,
  onGuardarEstilo,
  empresas,
  clientes,
  onSubmit,
  onClose,
  titulo,
}: {
  initial?: Proforma;
  numeroSugerido: string;
  /** Empresa con que arranca una proforma nueva (la de la última creada). */
  empresaInicial?: string;
  /** Diseño, secciones y textos predeterminados de cada empresa: se aplican al elegirla. */
  estiloDe: (empresaId: string) => EstiloProforma;
  /** Guarda el aspecto actual como predeterminado de la empresa (check al pie del diseño). */
  onGuardarEstilo?: (empresaId: string, estilo: EstiloProforma) => void;
  /** Empresas registradas, para elegir la emisora. */
  empresas: DatosEmpresa[];
  /** Registro de clientes: al elegir uno se completan RUC, contacto y cargo. */
  clientes: Cliente[];
  onSubmit: (input: NewProformaInput) => void;
  onClose: () => void;
  /** Título del modal; por defecto "Nueva proforma" o "Editar proforma" según haya `initial`. */
  titulo?: string;
}) {
  const [empresaId, setEmpresaId] = useState(() => {
    const preferida = initial?.empresaId ?? empresaInicial;
    return empresas.some((e) => e.id === preferida) ? preferida! : (empresas[0]?.id ?? '');
  });
  const empresa = empresas.find((e) => e.id === empresaId) ?? empresas[0] ?? DATOS_EMPRESA_VACIOS;
  // Aviso junto a un check cuyo contenido no está cargado en la empresa elegida (ej. firma sin imagen).
  const avisos: Partial<Record<keyof OpcionesProforma, string>> = {
    logo: empresa.logo ? undefined : `${empresa.nombre || 'Esta empresa'} no tiene logo cargado.`,
    firma: empresa.firma ? undefined : 'Sin imagen de firma: saldrá solo la línea para firmar.',
    datosBancarios:
      empresa.banco || empresa.numeroCuenta || empresa.numeroCci
        ? undefined
        : `${empresa.nombre || 'Esta empresa'} no tiene datos bancarios.`,
  };
  const [numero, setNumero] = useState(initial?.numero ?? numeroSugerido);
  const [fecha, setFecha] = useState(initial?.fecha ?? todayIso());
  const [validezDias, setValidezDias] = useState(initial?.validezDias?.toString() ?? '15');
  const [tipo, setTipo] = useState<TipoProforma>(initial?.tipo ?? 'productos');
  const esServicio = tipo === 'servicio';
  const [clienteNombre, setClienteNombre] = useState(initial?.clienteNombre ?? '');
  const [clienteRuc, setClienteRuc] = useState(initial?.clienteRuc ?? '');
  const [clienteContacto, setClienteContacto] = useState(initial?.clienteContacto ?? '');
  const [clienteCargo, setClienteCargo] = useState(initial?.clienteCargo ?? '');
  const [items, setItems] = useState<ItemProforma[]>(initial?.items?.length ? initial.items : [itemVacio()]);
  // Una proforma nueva arranca con el diseño predeterminado de su empresa; una editada o duplicada, con el suyo.
  const [base] = useState<EstiloProforma>(() => (initial ? estiloDeProforma(initial) : estiloDe(empresaId)));
  const [introduccion, setIntroduccion] = useState(base.introduccion);
  const [nota, setNota] = useState(base.nota);
  const [diseno, setDiseno] = useState<DisenoProforma>(base.diseno);
  const [fuente, setFuente] = useState<FuenteProforma>(base.fuente);
  const [colorAcento, setColorAcento] = useState(base.colorAcento);
  const [opciones, setOpciones] = useState<OpcionesProforma>(base.opciones);
  const [previsualizando, setPrevisualizando] = useState(false);
  // Los textos que ya escribiste (o los de la proforma que editas) no se pisan al cambiar de empresa.
  const [textosPropios, setTextosPropios] = useState(!!initial);
  // Los editores de texto no son controlados: cambiar esta clave los vuelve a montar con el texto nuevo.
  const [versionTextos, setVersionTextos] = useState(0);
  const [guardarComoPredeterminado, setGuardarComoPredeterminado] = useState(false);
  const predeterminado = empresa.estiloProforma;
  const esElPredeterminado =
    !!predeterminado &&
    predeterminado.diseno === diseno &&
    predeterminado.fuente === fuente &&
    (diseno === 'clasico' || predeterminado.colorAcento === colorAcento);

  /** Al cambiar la empresa emisora, la proforma toma el diseño (y, si no los tocaste, los textos) de esa empresa. */
  function cambiarEmpresa(id: string) {
    setEmpresaId(id);
    const estilo = estiloDe(id);
    setDiseno(estilo.diseno);
    setFuente(estilo.fuente);
    setColorAcento(estilo.colorAcento);
    if (textosPropios) {
      setOpciones((prev) => ({ ...estilo.opciones, introduccion: prev.introduccion, notas: prev.notas }));
    } else {
      setOpciones(estilo.opciones);
      setIntroduccion(estilo.introduccion);
      setNota(estilo.nota);
      setVersionTextos((v) => v + 1);
    }
  }

  function actualizarItem(id: string, cambios: Partial<ItemProforma>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...cambios } : it)));
  }

  function eliminarItem(id: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  }

  function textoLimpio(html: string): string {
    return htmlVacio(html) ? '' : sanitizarHtml(html);
  }

  function armarInput(): NewProformaInput {
    return {
      numero: numero.trim(),
      fecha,
      validezDias: parseInt(validezDias, 10) || 0,
      tipo,
      clienteNombre: clienteNombre.trim(),
      clienteRuc: clienteRuc.trim(),
      clienteContacto: clienteContacto.trim(),
      clienteCargo: clienteCargo.trim(),
      items: items
        .filter((it) => it.descripcion.trim() !== '')
        .map((it) => ({ ...it, descripcion: it.descripcion.trim() })),
      empresaId,
      introduccion: textoLimpio(introduccion),
      nota: textoLimpio(nota),
      diseno,
      fuente,
      colorAcento,
      opciones,
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = armarInput();
    onSubmit(input);
    if (guardarComoPredeterminado && empresaId) onGuardarEstilo?.(empresaId, estiloDeProforma(input));
    onClose();
  }

  return (
    <Modal title={titulo ?? (initial ? 'Editar proforma' : 'Nueva proforma')} onClose={onClose} maxWidth="max-w-3xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {empresas.length > 1 && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Empresa emisora</label>
            <select value={empresaId} onChange={(e) => cambiarEmpresa(e.target.value)} className={inputClase}>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                  {e.ruc ? ` — RUC ${e.ruc}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Número</label>
            <input
              required
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="041-2026"
              className={inputClase}
            />
            <p className="text-xs text-slate-400 mt-1">Correlativo-año. Se sugiere solo el siguiente disponible.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha</label>
            <input required type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputClase} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Válida por (días hábiles)</label>
            <input
              type="number"
              min="1"
              value={validezDias}
              onChange={(e) => setValidezDias(e.target.value)}
              className={inputClase}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de proforma</label>
          <div className="flex gap-2">
            {(
              [
                ['productos', '📦 Productos / bienes'],
                ['servicio', '⏱️ Servicio por horas'],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                type="button"
                key={valor}
                onClick={() => setTipo(valor)}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition ${
                  tipo === valor
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
          {esServicio && (
            <p className="text-xs text-slate-400 mt-1">
              Cada ítem se cobra por horas trabajadas × tarifa por hora, en vez de cantidad × precio unitario.
            </p>
          )}
        </div>

        <div className="border-t border-slate-100 pt-4">
          <p className="text-sm font-medium text-slate-700 mb-2">Cliente (destinatario)</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nombre / Razón social</label>
              <CampoCliente
                clientes={clientes}
                valor={clienteNombre}
                ruc={clienteRuc}
                onChange={setClienteNombre}
                onElegir={(c) => {
                  setClienteRuc(c.ruc);
                  setClienteContacto(c.contacto);
                  setClienteCargo(c.cargo);
                }}
                className={inputClase}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">RUC</label>
              <input value={clienteRuc} onChange={(e) => setClienteRuc(e.target.value)} className={inputClase} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Dirigido a</label>
              <input
                value={clienteContacto}
                onChange={(e) => setClienteContacto(e.target.value)}
                placeholder="Nombre de la persona de contacto"
                className={inputClase}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Cargo</label>
              <input
                value={clienteCargo}
                onChange={(e) => setClienteCargo(e.target.value)}
                placeholder="Gerente General"
                className={inputClase}
              />
            </div>
          </div>
        </div>

        <SeccionTexto
          titulo="Texto de presentación"
          ayuda="Va antes de los ítems. Ej.: saludo y motivo de la proforma."
          activo={opciones.introduccion}
          onActivo={(v) => setOpciones((prev) => ({ ...prev, introduccion: v }))}
        >
          <EditorTexto
            key={`intro-${versionTextos}`}
            valor={introduccion}
            onChange={(html) => {
              setIntroduccion(html);
              setTextosPropios(true);
            }}
            fuente={fuenteCss(fuente)}
            placeholder="De nuestra consideración: Por medio de la presente…"
          />
        </SeccionTexto>

        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-medium text-slate-700">Ítems</p>
              <p className="text-xs text-slate-400">La primera línea sale como título en negrita; las siguientes, como detalle.</p>
            </div>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, itemVacio()])}
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              + Agregar ítem
            </button>
          </div>
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="border border-slate-200 rounded-lg p-2 space-y-2">
                <textarea
                  value={item.descripcion}
                  onChange={(e) => actualizarItem(item.id, { descripcion: e.target.value })}
                  placeholder={
                    esServicio
                      ? 'Título del servicio\nDetalle de lo que se va a hacer (en las líneas siguientes)'
                      : 'Nombre del producto\nCaracterísticas o detalle (en las líneas siguientes)'
                  }
                  rows={3}
                  className={`${inputClase} w-full resize-y`}
                />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    {esServicio ? 'Horas' : 'Cant.'}
                    <input
                      type="number"
                      min="0"
                      step={esServicio ? '0.5' : '1'}
                      value={item.cantidad}
                      onChange={(e) => actualizarItem(item.id, { cantidad: parseFloat(e.target.value) || 0 })}
                      className={`${inputClase} w-16`}
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    {esServicio ? 'Tarifa/hora' : 'P. unitario'}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.precioUnitario}
                      onChange={(e) => actualizarItem(item.id, { precioUnitario: parseFloat(e.target.value) || 0 })}
                      className={`${inputClase} w-24`}
                    />
                  </label>
                  <div className="ml-auto text-sm font-medium text-slate-700 whitespace-nowrap">
                    Total: {formatMonto(totalItemProforma(item))}
                  </div>
                  <button
                    type="button"
                    onClick={() => eliminarItem(item.id)}
                    disabled={items.length <= 1}
                    className="text-rose-600 hover:underline text-xs font-medium disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end items-center gap-3 mt-2 text-sm">
            {esServicio && (
              <span className="text-slate-500">
                Total horas: {items.reduce((sum, it) => sum + it.cantidad, 0)}
              </span>
            )}
            <span className="font-semibold text-slate-800">Total: {formatMonto(totalProforma(items))}</span>
          </div>
        </div>

        <SeccionTexto
          titulo="Términos y condiciones"
          ayuda="Va después del total. Ej.: plazo de entrega, garantía, forma de pago, incluye/no incluye IGV."
          activo={opciones.notas}
          onActivo={(v) => setOpciones((prev) => ({ ...prev, notas: v }))}
        >
          <EditorTexto
            key={`nota-${versionTextos}`}
            valor={nota}
            onChange={(html) => {
              setNota(html);
              setTextosPropios(true);
            }}
            fuente={fuenteCss(fuente)}
            placeholder="Ej.: Tiempo de entrega 5 días hábiles. Garantía de 12 meses. Precios incluyen IGV."
          />
        </SeccionTexto>

        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <p className="text-sm font-medium text-slate-700">Diseño del PDF</p>
            {predeterminado && (
              <p className="text-xs text-slate-400 text-right">
                Predeterminado de {empresa.nombre || 'esta empresa'}: <b>{nombreDiseno(predeterminado.diseno)}</b>
              </p>
            )}
          </div>
          <SelectorDiseno
            diseno={diseno}
            onDiseno={setDiseno}
            fuente={fuente}
            onFuente={setFuente}
            colorAcento={colorAcento}
            onColorAcento={setColorAcento}
            muestra={`Proforma N.° ${numero || '001-2026'} · S/ 5,500.00`}
          />

          <p className="text-sm font-medium text-slate-700 mt-4 mb-2">Qué incluir en la proforma</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {OPCIONES_PROFORMA_ETIQUETAS.filter(([clave]) => clave !== 'introduccion' && clave !== 'notas').map(([clave, etiqueta]) => (
              <label key={clave} className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opciones[clave]}
                  onChange={(e) => setOpciones((prev) => ({ ...prev, [clave]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>
                  {etiqueta}
                  {opciones[clave] && avisos?.[clave] && (
                    <span className="block text-xs text-amber-600">{avisos[clave]}</span>
                  )}
                </span>
              </label>
            ))}
          </div>

          {onGuardarEstilo && empresaId && (
            <label className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={guardarComoPredeterminado}
                onChange={(e) => setGuardarComoPredeterminado(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>
                Usar este diseño como predeterminado de <b>{empresa.nombre || 'esta empresa'}</b>
                <span className="block text-xs text-slate-500">
                  {esElPredeterminado
                    ? 'Ya es su diseño; al marcarlo también se guardan las secciones y los textos de esta proforma.'
                    : `Las próximas proformas de ${empresa.nombre || 'esta empresa'} arrancarán con este diseño, sus secciones y sus textos.`}
                </span>
              </span>
            </label>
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
            type="button"
            onClick={() => setPrevisualizando(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Vista previa
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700"
          >
            Guardar
          </button>
        </div>
      </form>

      {previsualizando && (
        <ProformaPreview
          proforma={{ ...armarInput(), id: initial?.id ?? 'borrador' }}
          datosEmpresa={empresa}
          textoCerrar="Volver a editar"
          onClose={() => setPrevisualizando(false)}
        />
      )}
    </Modal>
  );
}
