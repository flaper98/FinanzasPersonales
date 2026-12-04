import { useState } from 'react';
import type {
  Cliente,
  DatosEmpresa,
  EstiloSolicitud,
  FuenteProforma,
  NewSolicitudPagoInput,
  PlantillaDocumento,
  Proforma,
  SolicitudPago,
  TipoOrden,
} from '../../types';
import { Modal } from '../common/Modal';
import { EditorTexto } from '../common/EditorTexto';
import { CampoCliente } from '../Clientes/CampoCliente';
import { SelectorColor } from '../Proformas/SelectorDiseno';
import { DatosBancariosRapidos, type DatosBancarios } from '../Proformas/DatosBancariosRapidos';
import { SolicitudPagoVista } from './SolicitudPagoVista';
import { DATOS_EMPRESA_VACIOS } from '../../context/FinanceContext';
import { totalProforma } from '../../lib/calculations';
import { variablesFaltantesEn } from '../../lib/documentos';
import { htmlVacio, sanitizarHtml } from '../../lib/html';
import { todayIso } from '../../lib/monthUtils';
import { FUENTES_PROFORMA, fuenteCss } from '../../lib/proformaDiseno';
import {
  TIPOS_ORDEN,
  VARIABLES_SOLICITUD,
  asuntoSugerido,
  estiloDeSolicitud,
  lugarSugerido,
  siguienteNumeroSolicitud,
  solicitudDesdeProforma,
  valoresSolicitud,
} from '../../lib/solicitudPago';

const inputClase =
  'w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';
const etiquetaClase = 'block text-xs font-medium text-slate-500 mb-1';

function formatMonto(n: number): string {
  return n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
}

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-slate-100 pt-4">
      <p className="text-sm font-medium text-slate-700">{titulo}</p>
      {ayuda && <p className="text-xs text-slate-400 mt-0.5">{ayuda}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

function anioDe(fecha: string): number {
  return Number(fecha.slice(0, 4)) || new Date().getFullYear();
}

export function SolicitudPagoForm({
  titulo,
  initial,
  editando = false,
  empresaInicial,
  empresas,
  clientes,
  proformas,
  solicitudes,
  plantillas,
  estiloDe,
  onGuardarEstilo,
  onGuardarBanco,
  onSubmit,
  onClose,
}: {
  titulo: string;
  /**
   * Datos de partida: una solicitud a editar o duplicar (trae su texto), o lo
   * que sale de una proforma (sin texto: se usa el predeterminado de la empresa).
   */
  initial?: Partial<NewSolicitudPagoInput>;
  /** Editando una existente: no se cambia su número, lugar ni texto al cambiar de empresa. */
  editando?: boolean;
  empresaInicial?: string;
  empresas: DatosEmpresa[];
  clientes: Cliente[];
  proformas: Proforma[];
  /** Todas las solicitudes, para numerar cada empresa por separado. */
  solicitudes: SolicitudPago[];
  /** Documentos de Cotizaciones que se pueden sumar al PDF. */
  plantillas: PlantillaDocumento[];
  /** Texto y formato predeterminados de cada empresa. */
  estiloDe: (empresaId: string) => EstiloSolicitud;
  onGuardarEstilo: (empresaId: string, estilo: EstiloSolicitud) => void;
  /** Guarda en la empresa la cuenta para pagos cargada desde aquí (si no tenía). */
  onGuardarBanco?: (empresaId: string, datos: DatosBancarios) => void;
  onSubmit: (input: NewSolicitudPagoInput) => void;
  onClose: () => void;
}) {
  const [empresaId, setEmpresaId] = useState(() => {
    const preferida = initial?.empresaId ?? empresaInicial;
    return empresas.some((e) => e.id === preferida) ? preferida! : (empresas[0]?.id ?? '');
  });
  const empresaDe = (id: string) => empresas.find((e) => e.id === id) ?? empresas[0] ?? DATOS_EMPRESA_VACIOS;
  const empresa = empresaDe(empresaId);
  const tieneBanco = !!(empresa.banco || empresa.numeroCuenta || empresa.numeroCci);

  const [fecha, setFecha] = useState(initial?.fecha ?? todayIso());
  const [numero, setNumero] = useState(
    () => initial?.numero ?? siguienteNumeroSolicitud(empresa, solicitudes, anioDe(initial?.fecha ?? todayIso())),
  );
  // Al cambiar de empresa (o de año), el número y el lugar se recalculan, salvo que los hayas escrito a mano.
  const [numeroPropio, setNumeroPropio] = useState(editando || !!initial?.numero);
  const [lugar, setLugar] = useState(initial?.lugar ?? lugarSugerido(empresa, solicitudes));
  const [lugarPropio, setLugarPropio] = useState(editando || initial?.lugar !== undefined);

  const [proformaId, setProformaId] = useState<string | null>(initial?.proformaId ?? null);
  const [clienteNombre, setClienteNombre] = useState(initial?.clienteNombre ?? '');
  const [clienteRuc, setClienteRuc] = useState(initial?.clienteRuc ?? '');
  const [clienteDireccion, setClienteDireccion] = useState(initial?.clienteDireccion ?? '');
  const [clienteContacto, setClienteContacto] = useState(initial?.clienteContacto ?? '');
  const [clienteCargo, setClienteCargo] = useState(initial?.clienteCargo ?? '');

  const [servicio, setServicio] = useState(initial?.servicio ?? '');
  const [monto, setMonto] = useState(initial?.monto ? String(initial.monto) : '');
  const [tipoOrden, setTipoOrden] = useState<TipoOrden>(initial?.tipoOrden ?? 'servicio');
  const [numeroOrden, setNumeroOrden] = useState(initial?.numeroOrden ?? '');
  const [fechaOrden, setFechaOrden] = useState(initial?.fechaOrden ?? '');
  const [expedienteSiaf, setExpedienteSiaf] = useState(initial?.expedienteSiaf ?? '');
  // El asunto se arma solo a partir del servicio hasta que lo escribas a mano.
  const [asunto, setAsunto] = useState(initial?.asunto ?? '');
  const [asuntoPropio, setAsuntoPropio] = useState(initial?.asunto !== undefined);
  const asuntoFinal = asuntoPropio ? asunto : asuntoSugerido(servicio);

  // Texto y formato: los de la solicitud que se edita/duplica, o los predeterminados de su empresa.
  const traeTexto = initial?.cuerpo !== undefined;
  const [base] = useState<EstiloSolicitud>(() =>
    traeTexto ? estiloDeSolicitud(initial as EstiloSolicitud) : estiloDe(empresaId),
  );
  const [cuerpo, setCuerpo] = useState(base.cuerpo);
  const [adjuntos, setAdjuntos] = useState<string[]>(base.adjuntos);
  const [cierre, setCierre] = useState(base.cierre);
  const [colorAcento, setColorAcento] = useState(base.colorAcento);
  const [fuente, setFuente] = useState<FuenteProforma>(base.fuente);
  const [logo, setLogo] = useState(base.logo);
  const [firma, setFirma] = useState(base.firma);
  const [datosBancarios, setDatosBancarios] = useState(base.datosBancarios);
  const [plantillaIds, setPlantillaIds] = useState<string[]>(base.plantillaIds);
  const [textosPropios, setTextosPropios] = useState(traeTexto);
  /** Cambia para volver a montar los editores (no controlados) con el texto de otra empresa. */
  const [versionTextos, setVersionTextos] = useState(0);
  const [guardarPredeterminado, setGuardarPredeterminado] = useState(false);
  const [previsualizando, setPrevisualizando] = useState(false);

  const proformasOrdenadas = [...proformas].sort((a, b) => b.fecha.localeCompare(a.fecha));

  function cambiarEmpresa(id: string, fechaActual = fecha) {
    setEmpresaId(id);
    const nueva = empresaDe(id);
    if (!numeroPropio) setNumero(siguienteNumeroSolicitud(nueva, solicitudes, anioDe(fechaActual)));
    if (!lugarPropio) setLugar(lugarSugerido(nueva, solicitudes));
    if (editando) return;
    const estilo = estiloDe(id);
    setColorAcento(estilo.colorAcento);
    setFuente(estilo.fuente);
    setLogo(estilo.logo);
    setFirma(estilo.firma);
    setDatosBancarios(estilo.datosBancarios);
    setPlantillaIds(estilo.plantillaIds);
    if (!textosPropios) {
      setCuerpo(estilo.cuerpo);
      setAdjuntos(estilo.adjuntos);
      setCierre(estilo.cierre);
      setVersionTextos((v) => v + 1);
    }
  }

  function cambiarFecha(valor: string) {
    setFecha(valor);
    if (!numeroPropio && valor) setNumero(siguienteNumeroSolicitud(empresa, solicitudes, anioDe(valor)));
  }

  function elegirCliente(c: Cliente) {
    setClienteRuc(c.ruc);
    setClienteDireccion(c.direccion);
    setClienteContacto(c.contacto);
    setClienteCargo(c.cargo);
  }

  function cambiarProforma(id: string) {
    const p = proformas.find((x) => x.id === id);
    setProformaId(p?.id ?? null);
    if (!p) return;
    const datos = solicitudDesdeProforma(p, clientes);
    if (datos.empresaId !== empresaId && empresas.some((e) => e.id === datos.empresaId)) cambiarEmpresa(datos.empresaId);
    setClienteNombre(datos.clienteNombre);
    setClienteRuc(datos.clienteRuc);
    setClienteDireccion(datos.clienteDireccion);
    setClienteContacto(datos.clienteContacto);
    setClienteCargo(datos.clienteCargo);
    if (!servicio.trim()) setServicio(datos.servicio);
    setMonto(String(datos.monto));
  }

  function cambiarAdjunto(i: number, valor: string) {
    setAdjuntos((prev) => prev.map((a, j) => (j === i ? valor : a)));
    setTextosPropios(true);
  }

  function moverAdjunto(i: number, paso: -1 | 1) {
    setAdjuntos((prev) => {
      const j = i + paso;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
    setTextosPropios(true);
  }

  function quitarAdjunto(i: number) {
    setAdjuntos((prev) => prev.filter((_, j) => j !== i));
    setTextosPropios(true);
  }

  function alternarPlantilla(id: string, incluir: boolean) {
    setPlantillaIds((prev) => plantillas.map((p) => p.id).filter((pid) => (pid === id ? incluir : prev.includes(pid))));
  }

  function textoLimpio(html: string): string {
    return htmlVacio(html) ? '' : sanitizarHtml(html);
  }

  function armarInput(): NewSolicitudPagoInput {
    return {
      empresaId,
      numero: numero.trim(),
      fecha,
      lugar: lugar.trim(),
      clienteNombre: clienteNombre.trim(),
      clienteRuc: clienteRuc.trim(),
      clienteDireccion: clienteDireccion.trim(),
      clienteContacto: clienteContacto.trim(),
      clienteCargo: clienteCargo.trim(),
      proformaId,
      servicio: servicio.trim(),
      monto: Math.round((parseFloat(monto) || 0) * 100) / 100,
      tipoOrden,
      numeroOrden: numeroOrden.trim(),
      fechaOrden,
      expedienteSiaf: expedienteSiaf.trim(),
      asunto: asuntoFinal.trim(),
      cuerpo: textoLimpio(cuerpo),
      adjuntos: adjuntos.map((a) => a.trim()).filter(Boolean),
      cierre: textoLimpio(cierre),
      colorAcento,
      fuente,
      logo,
      firma,
      datosBancarios,
      plantillaIds,
      pagada: initial?.pagada ?? false,
    };
  }

  const borrador: SolicitudPago = { ...armarInput(), id: 'borrador' };
  const faltantes = variablesFaltantesEn(
    [borrador.cuerpo, borrador.cierre, ...borrador.adjuntos],
    valoresSolicitud(borrador, empresa),
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = armarInput();
    onSubmit(input);
    if (guardarPredeterminado && empresaId) onGuardarEstilo(empresaId, estiloDeSolicitud(input));
    onClose();
  }

  return (
    <Modal title={titulo} onClose={onClose} maxWidth="max-w-3xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {empresas.length > 1 && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Empresa / persona que cobra</label>
            <select value={empresaId} onChange={(e) => cambiarEmpresa(e.target.value)} className={inputClase}>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                  {e.ruc ? ` — RUC ${e.ruc}` : ''}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400 mt-1">
              Cada empresa lleva su propia numeración, su membrete y su firma.
            </p>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={etiquetaClase}>N.° de carta</label>
            <input
              required
              value={numero}
              onChange={(e) => {
                setNumero(e.target.value);
                setNumeroPropio(true);
              }}
              placeholder="016-2026-FAPH"
              className={inputClase}
            />
          </div>
          <div>
            <label className={etiquetaClase}>Fecha</label>
            <input required type="date" value={fecha} onChange={(e) => cambiarFecha(e.target.value)} className={inputClase} />
          </div>
          <div>
            <label className={etiquetaClase}>Lugar</label>
            <input
              required
              value={lugar}
              onChange={(e) => {
                setLugar(e.target.value);
                setLugarPropio(true);
              }}
              placeholder="Bolognesi"
              className={inputClase}
            />
          </div>
        </div>

        <div>
          <label className={etiquetaClase}>Proforma (opcional)</label>
          <select value={proformaId ?? ''} onChange={(e) => cambiarProforma(e.target.value)} className={inputClase}>
            <option value="">Sin proforma</option>
            {proformasOrdenadas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.numero} · {p.clienteNombre || 'sin cliente'} · {formatMonto(totalProforma(p.items))}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">Al elegirla se completan el cliente, el servicio y el monto.</p>
        </div>

        <Seccion titulo="Cliente (destinatario)">
          <div className="grid grid-cols-[1fr_10rem] gap-3">
            <div>
              <label className={etiquetaClase}>Nombre / razón social</label>
              <CampoCliente
                clientes={clientes}
                valor={clienteNombre}
                ruc={clienteRuc}
                onChange={setClienteNombre}
                onElegir={elegirCliente}
                className={inputClase}
              />
            </div>
            <div>
              <label className={etiquetaClase}>RUC</label>
              <input value={clienteRuc} onChange={(e) => setClienteRuc(e.target.value)} className={inputClase} />
            </div>
          </div>
          <div className="mt-3">
            <label className={etiquetaClase}>Dirección</label>
            <input
              value={clienteDireccion}
              onChange={(e) => setClienteDireccion(e.target.value)}
              placeholder="Jr. 7 de Junio S/N – Tahuanía, Atalaya, Ucayali"
              className={inputClase}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <label className={etiquetaClase}>Atención (persona, opcional)</label>
              <input
                value={clienteContacto}
                onChange={(e) => setClienteContacto(e.target.value)}
                placeholder="Juan Pérez"
                className={inputClase}
              />
            </div>
            <div>
              <label className={etiquetaClase}>Cargo / oficina</label>
              <input
                value={clienteCargo}
                onChange={(e) => setClienteCargo(e.target.value)}
                placeholder="Sub Gerente de Logística y Patrimonio"
                className={inputClase}
              />
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Servicio y orden">
          <div className="grid grid-cols-[1fr_9rem] gap-3">
            <div>
              <label className={etiquetaClase}>Servicio</label>
              <input
                required
                value={servicio}
                onChange={(e) => setServicio(e.target.value)}
                placeholder="Servicio de desarrollo e implementación del Sistema de Inventario"
                className={inputClase}
              />
            </div>
            <div>
              <label className={etiquetaClase}>Monto (S/)</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className={inputClase}
              />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3 mt-3">
            <div>
              <label className={etiquetaClase}>Tipo</label>
              <select value={tipoOrden} onChange={(e) => setTipoOrden(e.target.value as TipoOrden)} className={inputClase}>
                {TIPOS_ORDEN.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.etiqueta}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={etiquetaClase}>N.° de orden</label>
              <input
                value={numeroOrden}
                onChange={(e) => setNumeroOrden(e.target.value)}
                placeholder="0001116"
                className={inputClase}
              />
            </div>
            <div>
              <label className={etiquetaClase}>Fecha de la orden</label>
              <input type="date" value={fechaOrden} onChange={(e) => setFechaOrden(e.target.value)} className={inputClase} />
            </div>
            <div>
              <label className={etiquetaClase}>Expediente SIAF</label>
              <input
                value={expedienteSiaf}
                onChange={(e) => setExpedienteSiaf(e.target.value)}
                placeholder="0000001727"
                className={inputClase}
              />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline justify-between">
              <label className={etiquetaClase}>Asunto</label>
              {asuntoPropio && servicio.trim() && asunto !== asuntoSugerido(servicio) && (
                <button
                  type="button"
                  onClick={() => setAsuntoPropio(false)}
                  className="text-xs text-brand-600 hover:underline"
                >
                  ↺ Armarlo con el servicio
                </button>
              )}
            </div>
            <input
              value={asuntoFinal}
              onChange={(e) => {
                setAsunto(e.target.value);
                setAsuntoPropio(true);
              }}
              placeholder="Presento entregables y solicito pago por el servicio de…"
              className={inputClase}
            />
          </div>
        </Seccion>

        <Seccion
          titulo="Texto de la carta"
          ayuda='Los datos entre llaves, como {{MONTO}} o {{ORDEN}}, se completan solos. Insértalos con "+ Dato".'
        >
          <EditorTexto
            key={`cuerpo-${versionTextos}`}
            valor={cuerpo}
            onChange={(html) => {
              setCuerpo(html);
              setTextosPropios(true);
            }}
            fuente={fuenteCss(fuente)}
            minAlto="9rem"
            variables={VARIABLES_SOLICITUD}
          />
        </Seccion>

        <Seccion titulo="Documentos que adjuntas" ayuda='Salen numerados bajo "Para tal efecto, adjunto la siguiente documentación:".'>
          <div className="space-y-1.5">
            {adjuntos.map((a, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="w-5 h-5 shrink-0 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold grid place-items-center">
                  {i + 1}
                </span>
                <input value={a} onChange={(e) => cambiarAdjunto(i, e.target.value)} className={inputClase} />
                <button
                  type="button"
                  title="Subir"
                  onClick={() => moverAdjunto(i, -1)}
                  disabled={i === 0}
                  className="w-7 h-7 shrink-0 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  title="Bajar"
                  onClick={() => moverAdjunto(i, 1)}
                  disabled={i === adjuntos.length - 1}
                  className="w-7 h-7 shrink-0 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  title="Quitar"
                  onClick={() => quitarAdjunto(i)}
                  className="w-7 h-7 shrink-0 rounded hover:bg-rose-50 text-rose-500"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setAdjuntos((prev) => [...prev, '']);
              setTextosPropios(true);
            }}
            className="mt-2 text-xs font-medium text-brand-600 hover:underline"
          >
            + Agregar documento
          </button>
        </Seccion>

        <Seccion titulo="Despedida">
          <EditorTexto
            key={`cierre-${versionTextos}`}
            valor={cierre}
            onChange={(html) => {
              setCierre(html);
              setTextosPropios(true);
            }}
            fuente={fuenteCss(fuente)}
            minAlto="3.5rem"
          />
        </Seccion>

        <Seccion titulo="Formato">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className={etiquetaClase}>Color</p>
              <SelectorColor valor={colorAcento} onChange={setColorAcento} />
            </div>
            <div>
              <p className={etiquetaClase}>Letra del texto</p>
              <select
                value={fuente}
                onChange={(e) => setFuente(e.target.value as FuenteProforma)}
                className={inputClase}
                style={{ fontFamily: fuenteCss(fuente) }}
              >
                {FUENTES_PROFORMA.map((f) => (
                  <option key={f.valor} value={f.valor} style={{ fontFamily: f.css }}>
                    {f.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={logo}
                onChange={(e) => setLogo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Logo
              {logo && !empresa.logo && <span className="text-xs text-slate-400">(no tiene logo cargado)</span>}
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={firma}
                onChange={(e) => setFirma(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Firma
              {firma && !empresa.firma && <span className="text-xs text-slate-400">(sin imagen: solo la línea)</span>}
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={datosBancarios}
                onChange={(e) => setDatosBancarios(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Datos bancarios para el abono
              {datosBancarios && !tieneBanco && !onGuardarBanco && (
                <span className="text-xs text-slate-400">(no tiene cuenta cargada)</span>
              )}
            </label>
          </div>
          {datosBancarios && !tieneBanco && onGuardarBanco && empresaId && (
            <div className="mt-3">
              <DatosBancariosRapidos
                key={empresaId}
                empresa={empresa}
                onGuardar={(datos) => onGuardarBanco(empresaId, datos)}
              />
            </div>
          )}
        </Seccion>

        {plantillas.length > 0 && (
          <Seccion titulo="También en el mismo PDF" ayuda="Documentos de Cotizaciones que van después de la carta, ya llenos y firmados.">
            <div className="space-y-1.5">
              {plantillas.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plantillaIds.includes(p.id)}
                    onChange={(e) => alternarPlantilla(p.id, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  {p.nombre}
                </label>
              ))}
            </div>
          </Seccion>
        )}

        <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer border-t border-slate-100 pt-4">
          <input
            type="checkbox"
            checked={guardarPredeterminado}
            onChange={(e) => setGuardarPredeterminado(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            Usar este texto y formato en las próximas solicitudes de <b>{empresa.nombre || 'esta empresa'}</b>
            <span className="block text-xs text-slate-400">
              Texto, documentos adjuntos, despedida, color, letra, datos bancarios y documentos extra.
            </span>
          </span>
        </label>

        {servicio.trim() && faltantes.length > 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Faltan datos que usa la carta: <b>{faltantes.join(', ')}</b>. Saldrán resaltados en amarillo hasta que los
            completes.
          </p>
        )}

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
            Guardar y ver
          </button>
        </div>
      </form>

      {previsualizando && (
        <SolicitudPagoVista
          solicitud={borrador}
          empresa={empresa}
          plantillas={plantillas}
          onClose={() => setPrevisualizando(false)}
        />
      )}
    </Modal>
  );
}
