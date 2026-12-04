import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  Accion,
  Cliente,
  DatosEmpresa,
  Egreso,
  FinanceState,
  Ingreso,
  MonthData,
  NewEgresoInput,
  NewIngresoInput,
  NewPrestamoInput,
  NewPresupuestoProyectoInput,
  NewProformaInput,
  NewPaqueteCotizacionInput,
  NewClienteInput,
  NewSolicitudPagoInput,
  PlantillaDocumento,
  NewTarjetaCreditoInput,
  Prestamo,
  PresupuestoMensual,
  PresupuestoProyecto,
  Proforma,
  TarjetaCredito,
} from '../types';
import { loadState } from '../lib/storage';
import { apiGet, apiPut } from '../lib/api';
import { newId } from '../lib/id';
import {
  toggleAccion,
  toggleEstadoIngreso,
  esFinalizado,
  arrastrarEgresosFijos,
  arrastrarIngresosFijos,
  dashboardTotals,
  aplicarPagoAPrestamo,
  tarjetaIdDesdeValor,
  totalProforma,
} from '../lib/calculations';
import { currentMonthKey, monthKeyOfIso, nextMonthKey, sortedMonthKeys, todayIso } from '../lib/monthUtils';
import { normalizarDetalle } from '../lib/text';
import { CARTA_VACIA, COLOR_ACENTO_DEFAULT, OPCIONES_PROFORMA_DEFAULT, asignarModelosPropios } from '../lib/proformaDiseno';
import { textoPlanoAHtml } from '../lib/html';
import { plantillasIniciales } from '../lib/documentos';
import { clientesDesdeHistorial, registrarCliente } from '../lib/clientes';

interface FinanceContextValue {
  state: FinanceState;
  monthKeys: string[];
  selectedMonthKey: string;
  selectedMonth: MonthData | undefined;
  cargando: boolean;
  errorCarga: string | null;
  errorGuardado: string | null;
  /** true desde que cambia algo hasta que termina de guardarse en el servidor (incluye la espera del debounce). */
  hayCambiosSinGuardar: boolean;
  migracionDisponible: FinanceState | null;
  confirmarMigracion: () => void;
  descartarMigracion: () => void;
  setSelectedMonthKey: (key: string) => void;
  crearMesSiguiente: () => void;
  agregarIngreso: (input: NewIngresoInput) => void;
  actualizarIngreso: (id: string, input: NewIngresoInput) => void;
  eliminarIngreso: (id: string) => void;
  agregarEgreso: (input: NewEgresoInput) => void;
  actualizarEgreso: (id: string, input: NewEgresoInput) => void;
  eliminarEgreso: (id: string) => void;
  alternarPagado: (id: string) => void;
  alternarCobrado: (id: string) => void;
  actualizarSaldoInicial: (monto: number) => void;
  agregarTarjeta: (input: NewTarjetaCreditoInput) => void;
  actualizarTarjeta: (id: string, input: NewTarjetaCreditoInput) => void;
  eliminarTarjeta: (id: string) => void;
  agregarPrestamo: (input: NewPrestamoInput) => void;
  actualizarPrestamo: (id: string, input: NewPrestamoInput) => void;
  eliminarPrestamo: (id: string) => void;
  agregarProforma: (input: NewProformaInput) => void;
  actualizarProforma: (id: string, input: NewProformaInput) => void;
  eliminarProforma: (id: string) => void;
  agregarEmpresa: (input: DatosEmpresa) => string;
  /** Reemplaza los datos de la empresa con los dados (todos, o solo algunos, ej. la cuenta o el estilo). */
  actualizarEmpresa: (id: string, input: Partial<DatosEmpresa>) => void;
  eliminarEmpresa: (id: string) => void;
  guardarPlantillaDocumento: (plantilla: PlantillaDocumento) => void;
  eliminarPlantillaDocumento: (id: string) => void;
  agregarPaqueteCotizacion: (input: NewPaqueteCotizacionInput) => string;
  actualizarPaqueteCotizacion: (id: string, input: NewPaqueteCotizacionInput) => void;
  eliminarPaqueteCotizacion: (id: string) => void;
  agregarCliente: (input: NewClienteInput) => string;
  actualizarCliente: (id: string, input: NewClienteInput) => void;
  eliminarCliente: (id: string) => void;
  agregarSolicitudPago: (input: NewSolicitudPagoInput) => string;
  actualizarSolicitudPago: (id: string, input: NewSolicitudPagoInput) => void;
  eliminarSolicitudPago: (id: string) => void;
  alternarSolicitudPagada: (id: string) => void;
  agregarIngresoDesdeProforma: (proforma: Proforma) => void;
  agregarPresupuestoProyecto: (input: NewPresupuestoProyectoInput) => void;
  actualizarPresupuestoProyecto: (id: string, input: NewPresupuestoProyectoInput) => void;
  eliminarPresupuestoProyecto: (id: string) => void;
  actualizarPresupuestoMensual: (presupuesto: PresupuestoMensual) => void;
  agregarIngresoDesdeProyecto: (proyecto: PresupuestoProyecto) => void;
  agregarEgresosDesdeProyecto: (proyecto: PresupuestoProyecto) => void;
  asignarFuentePago: (egresoId: string, ingresoId: string | null) => void;
  reemplazarEstado: (nuevo: FinanceState) => void;
  importarFilas: (ingresos: NewIngresoInput[], egresos: NewEgresoInput[]) => void;
  vaciarMes: () => void;
  eliminarMes: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export const DATOS_EMPRESA_VACIOS: DatosEmpresa = {
  id: '',
  nombre: '',
  ruc: '',
  direccion: '',
  telefono: '',
  celular: '',
  email: '',
  banco: '',
  numeroCuenta: '',
  numeroCci: '',
  firma: '',
  logo: '',
  representante: '',
  dni: '',
  domicilio: '',
  huella: '',
  estiloProforma: null,
  estiloSolicitud: null,
};

/**
 * Normaliza el detalle de todo lo ya guardado (para que datos antiguos se
 * vean consistentes), rellena `saldoInicial` en meses guardados antes de que
 * existiera ese campo, y migra el esquema viejo de tarjeta de crédito: antes
 * había una sola `tarjetaCredito: { limite, saldoActual }` y los egresos
 * tenían `pagoConTarjeta: boolean`; ahora son varias `tarjetasCredito[]` y
 * cada egreso apunta a una con `tarjetaId`. Si detecta datos en el formato
 * viejo, crea una tarjeta "Mi tarjeta" con esos valores y reasigna los
 * egresos que tenían `pagoConTarjeta: true`.
 */
function normalizarDetallesEstado(state: FinanceState): FinanceState {
  const legado = state as FinanceState & { tarjetaCredito?: { limite: number; saldoActual: number } };

  let tarjetasCredito = legado.tarjetasCredito ?? [];
  let tarjetaLegadaId: string | null = null;
  if (tarjetasCredito.length === 0 && legado.tarjetaCredito && (legado.tarjetaCredito.limite > 0 || legado.tarjetaCredito.saldoActual > 0)) {
    tarjetaLegadaId = newId();
    tarjetasCredito = [
      {
        id: tarjetaLegadaId,
        nombre: 'Mi tarjeta',
        limite: legado.tarjetaCredito.limite,
        saldoActual: legado.tarjetaCredito.saldoActual,
        saldoActualUSD: 0,
        diaCorte: null,
        diaPago: null,
      },
    ];
  }
  // Completa saldoActualUSD en tarjetas guardadas antes de que existiera (asumido 0). Si venían
  // de la versión intermedia "una tarjeta = una sola moneda" (campo `moneda`), migra su saldo:
  // si esa tarjeta entera estaba marcada en dólares, ese saldo pasa a ser la pata en dólares.
  tarjetasCredito = tarjetasCredito.map((t) => {
    const legadoTarjeta = t as TarjetaCredito & { moneda?: 'PEN' | 'USD' };
    const { moneda, ...resto } = legadoTarjeta;
    if (moneda === 'USD') {
      return { ...resto, saldoActual: 0, saldoActualUSD: resto.saldoActual };
    }
    return { ...resto, saldoActualUSD: resto.saldoActualUSD ?? 0 };
  });

  const months: FinanceState['months'] = {};
  for (const [key, month] of Object.entries(state.months)) {
    months[key] = {
      ...month,
      saldoInicial: month.saldoInicial ?? 0,
      presupuesto: month.presupuesto ?? { montoTotal: 0, categorias: [] },
      ingresos: month.ingresos.map((i) => ({ ...i, detalle: normalizarDetalle(i.detalle) })),
      egresos: month.egresos.map((e) => {
        const legadoEgreso = e as Egreso & { pagoConTarjeta?: boolean };
        return {
          ...e,
          detalle: normalizarDetalle(e.detalle),
          prestamoId: e.prestamoId ?? null,
          tarjetaId: e.tarjetaId ?? (legadoEgreso.pagoConTarjeta && tarjetaLegadaId ? tarjetaLegadaId : null),
        };
      }),
    };
  }
  // Antes había una sola empresa (`datosEmpresa`): se convierte en la primera de la lista, y las proformas
  // sin `empresaId` quedan asignadas a ella. Merge con DATOS_EMPRESA_VACIOS para completar campos nuevos (ej. `logo`).
  const empresaLegada = state.datosEmpresa;
  const empresas: DatosEmpresa[] = (
    state.empresas ?? (empresaLegada && empresaLegada.nombre ? [{ ...empresaLegada, id: empresaLegada.id || 'empresa-principal' }] : [])
  ).map((e) => ({ ...DATOS_EMPRESA_VACIOS, ...e }));
  const empresaPorDefecto = empresas[0]?.id ?? '';
  const paquetesCotizacion = state.paquetesCotizacion ?? [];
  // Proformas guardadas antes de que existiera `tipo` (Productos vs. Servicio por horas) se asumen de tipo "productos",
  // y las anteriores a `diseno`/`opciones` salen con el diseño clásico y todas las secciones visibles (como se veían).
  const proformas: Proforma[] = (state.proformas ?? []).map((p) => ({
    ...p,
    tipo: p.tipo ?? 'productos',
    diseno: p.diseno ?? 'clasico',
    fuente: p.fuente ?? 'inter',
    colorAcento: p.colorAcento ?? COLOR_ACENTO_DEFAULT,
    introduccion: p.introduccion ?? '',
    // Las notas eran texto plano antes del editor con formato.
    nota: textoPlanoAHtml(p.nota ?? ''),
    opciones: { ...OPCIONES_PROFORMA_DEFAULT, ...p.opciones },
    empresaId: p.empresaId || empresaPorDefecto,
    carta: { ...CARTA_VACIA, ...p.carta },
  }));
  return {
    months,
    tarjetasCredito,
    prestamos: state.prestamos ?? [],
    proformas,
    // Una sola vez: cada empresa recibe su propio modelo de proforma (antes varias heredaban el mismo de sus proformas viejas).
    empresas: state.modelosPorEmpresa ? empresas : asignarModelosPropios(empresas, proformas),
    modelosPorEmpresa: true,
    presupuestosProyecto: state.presupuestosProyecto ?? [],
    // La primera vez se cargan los formatos de declaraciones juradas que pide la Municipalidad de Tahuania (editables).
    plantillasDocumento: state.plantillasDocumento ?? plantillasIniciales(newId),
    paquetesCotizacion,
    // El registro de clientes empieza con los de tus proformas y cotizaciones anteriores.
    clientes: state.clientes ?? clientesDesdeHistorial(state.proformas ?? [], paquetesCotizacion, newId),
    solicitudesPago: (state.solicitudesPago ?? []).map((s) => ({ ...s, datosBancarios: s.datosBancarios ?? true })),
  };
}

/** Datos del cliente de una proforma, para el registro de clientes. */
function clienteDeProforma(p: NewProformaInput): Partial<NewClienteInput> & { nombre: string } {
  return { nombre: p.clienteNombre, ruc: p.clienteRuc, contacto: p.clienteContacto, cargo: p.clienteCargo };
}

function clienteDeSolicitud(s: NewSolicitudPagoInput): Partial<NewClienteInput> & { nombre: string } {
  return {
    nombre: s.clienteNombre,
    ruc: s.clienteRuc,
    direccion: s.clienteDireccion,
    contacto: s.clienteContacto,
    cargo: s.clienteCargo,
  };
}

/**
 * Cuando un egreso vinculado a un préstamo (`prestamoId`) cambia de accion,
 * refleja ese pago (o su reversa) en el saldo del préstamo. No hace nada si
 * el egreso no está vinculado o si la accion no cambió.
 */
function ajustarPrestamosPorAccion(prestamos: Prestamo[], egresoAnterior: Egreso, nuevaAccion: Accion): Prestamo[] {
  if (!egresoAnterior.prestamoId || egresoAnterior.accion === nuevaAccion) return prestamos;
  const direccion = nuevaAccion === 'PAGADO' ? 1 : -1;
  return prestamos.map((p) =>
    p.id === egresoAnterior.prestamoId ? aplicarPagoAPrestamo(p, egresoAnterior.monto, direccion) : p,
  );
}

function ensureMonth(state: FinanceState, key: string): FinanceState {
  if (state.months[key]) return state;
  return {
    ...state,
    months: {
      ...state.months,
      [key]: { key, saldoInicial: 0, ingresos: [], egresos: [], presupuesto: { montoTotal: 0, categorias: [] } },
    },
  };
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinanceState>({
    months: {},
    tarjetasCredito: [],
    prestamos: [],
    proformas: [],
    empresas: [],
    presupuestosProyecto: [],
    plantillasDocumento: [],
    paquetesCotizacion: [],
    clientes: [],
    solicitudesPago: [],
  });
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey());
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [hayCambiosSinGuardar, setHayCambiosSinGuardar] = useState(false);
  const [migracionDisponible, setMigracionDisponible] = useState<FinanceState | null>(null);

  // Carga los datos de la cuenta desde el servidor al montar.
  useEffect(() => {
    let cancelado = false;
    apiGet<FinanceState>('/finance')
      .then((data) => {
        if (cancelado) return;
        const normalizado = normalizarDetallesEstado(data);
        setState(normalizado);
        const keys = sortedMonthKeys(Object.keys(normalizado.months));
        setSelectedMonthKey(keys.length > 0 ? keys[keys.length - 1] : currentMonthKey());

        // Si la cuenta está vacía y hay datos de una sesión anterior sin cuenta (localStorage), ofrece importarlos.
        if (keys.length === 0) {
          const local = loadState();
          if (local && Object.keys(local.months).length > 0) {
            setMigracionDisponible(normalizarDetallesEstado(local));
          }
        }
      })
      .catch((err) => {
        if (!cancelado) setErrorCarga(err instanceof Error ? err.message : 'No se pudo cargar tu información.');
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // Guarda en el servidor (con un pequeño debounce) cada vez que cambian los datos, una vez terminada la carga inicial.
  useEffect(() => {
    if (cargando) return;
    setHayCambiosSinGuardar(true);
    const timeout = window.setTimeout(() => {
      apiPut('/finance', state)
        .then(() => setErrorGuardado(null))
        .catch((err) => setErrorGuardado(err instanceof Error ? err.message : 'No se pudo guardar en el servidor.'))
        .finally(() => setHayCambiosSinGuardar(false));
    }, 800);
    return () => window.clearTimeout(timeout);
  }, [state, cargando]);

  // Avisa antes de cerrar/recargar la pestaña si todavía hay cambios sin confirmar en el servidor
  // (el guardado tiene un debounce de 800ms, así que hay una ventana corta donde se podría perder algo).
  useEffect(() => {
    if (!hayCambiosSinGuardar) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hayCambiosSinGuardar]);

  const monthKeys = useMemo(() => sortedMonthKeys(Object.keys(state.months)), [state.months]);

  useEffect(() => {
    if (!monthKeys.includes(selectedMonthKey) && monthKeys.length > 0) {
      setSelectedMonthKey(monthKeys[monthKeys.length - 1]);
    }
  }, [monthKeys, selectedMonthKey]);

  const selectedMonth = state.months[selectedMonthKey];

  function updateMonth(key: string, updater: (month: MonthData) => MonthData) {
    setState((prev) => {
      const withMonth = ensureMonth(prev, key);
      const month = withMonth.months[key];
      return {
        ...withMonth,
        months: {
          ...withMonth.months,
          [key]: updater(month),
        },
      };
    });
  }

  function confirmarMigracion() {
    if (!migracionDisponible) return;
    setState(migracionDisponible);
    const keys = sortedMonthKeys(Object.keys(migracionDisponible.months));
    setSelectedMonthKey(keys.length > 0 ? keys[keys.length - 1] : currentMonthKey());
    setMigracionDisponible(null);
  }

  function descartarMigracion() {
    setMigracionDisponible(null);
  }

  function crearMesSiguiente() {
    const keys = sortedMonthKeys(Object.keys(state.months));
    const ultimaClave = keys[keys.length - 1] ?? currentMonthKey();
    const nuevaClave = nextMonthKey(ultimaClave);
    if (state.months[nuevaClave]) {
      setSelectedMonthKey(nuevaClave);
      return;
    }
    const mesAnterior = state.months[ultimaClave];
    const ingresosFijosAnteriores = mesAnterior?.ingresos.filter((i) => i.fijo) ?? [];
    const ingresosArrastrados = arrastrarIngresosFijos(mesAnterior);
    const mapaIngresoId = new Map(ingresosFijosAnteriores.map((viejo, idx) => [viejo.id, ingresosArrastrados[idx].id]));
    const egresosArrastrados = arrastrarEgresosFijos(mesAnterior).map((e) => ({
      ...e,
      ingresoId: e.ingresoId && mapaIngresoId.has(e.ingresoId) ? mapaIngresoId.get(e.ingresoId)! : null,
    }));
    // El saldo con el que termina el mes anterior (saldo inicial + cobrado - pagado) pasa a ser el punto de partida del nuevo mes.
    const saldoInicial = dashboardTotals(mesAnterior).saldoReal;
    setState((prev) => ({
      ...prev,
      months: {
        ...prev.months,
        [nuevaClave]: {
          key: nuevaClave,
          saldoInicial,
          ingresos: ingresosArrastrados,
          egresos: egresosArrastrados,
          presupuesto: { montoTotal: 0, categorias: [] },
        },
      },
    }));
    setSelectedMonthKey(nuevaClave);
  }

  function agregarIngreso(input: NewIngresoInput) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: [...month.ingresos, { ...input, detalle: normalizarDetalle(input.detalle), id: newId() }],
    }));
  }

  function actualizarIngreso(id: string, input: NewIngresoInput) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: month.ingresos.map((i) =>
        i.id === id ? { ...i, ...input, detalle: normalizarDetalle(input.detalle) } : i,
      ),
    }));
  }

  function eliminarIngreso(id: string) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: month.ingresos.filter((i) => i.id !== id),
      egresos: month.egresos.map((e) => (e.ingresoId === id ? { ...e, ingresoId: null } : e)),
    }));
  }

  function agregarEgreso(input: NewEgresoInput) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      egresos: [
        ...month.egresos,
        {
          ...input,
          detalle: normalizarDetalle(input.detalle),
          id: newId(),
          finalizado: esFinalizado(input.cuotasTotales, input.cuotaActual),
        },
      ],
    }));
  }

  function actualizarEgreso(id: string, input: NewEgresoInput) {
    setState((prev) => {
      const month = prev.months[selectedMonthKey];
      if (!month) return prev;
      const anterior = month.egresos.find((e) => e.id === id);
      if (!anterior) return prev;

      const egresos = month.egresos.map((e) =>
        e.id === id
          ? {
              ...e,
              ...input,
              detalle: normalizarDetalle(input.detalle),
              finalizado: esFinalizado(input.cuotasTotales, input.cuotaActual),
            }
          : e,
      );

      return {
        ...prev,
        months: { ...prev.months, [selectedMonthKey]: { ...month, egresos } },
        prestamos: ajustarPrestamosPorAccion(prev.prestamos, anterior, input.accion),
      };
    });
  }

  function eliminarEgreso(id: string) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      egresos: month.egresos.filter((e) => e.id !== id),
    }));
  }

  function alternarPagado(id: string) {
    setState((prev) => {
      const month = prev.months[selectedMonthKey];
      if (!month) return prev;
      const anterior = month.egresos.find((e) => e.id === id);
      if (!anterior) return prev;
      const actualizado = toggleAccion(anterior);

      return {
        ...prev,
        months: {
          ...prev.months,
          [selectedMonthKey]: {
            ...month,
            egresos: month.egresos.map((e) => (e.id === id ? actualizado : e)),
          },
        },
        prestamos: ajustarPrestamosPorAccion(prev.prestamos, anterior, actualizado.accion),
      };
    });
  }

  function alternarCobrado(id: string) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: month.ingresos.map((i) => (i.id === id ? toggleEstadoIngreso(i) : i)),
    }));
  }

  function actualizarSaldoInicial(monto: number) {
    updateMonth(selectedMonthKey, (month) => ({ ...month, saldoInicial: monto }));
  }

  function agregarTarjeta(input: NewTarjetaCreditoInput) {
    setState((prev) => ({ ...prev, tarjetasCredito: [...prev.tarjetasCredito, { ...input, id: newId() }] }));
  }

  function actualizarTarjeta(id: string, input: NewTarjetaCreditoInput) {
    setState((prev) => ({
      ...prev,
      tarjetasCredito: prev.tarjetasCredito.map((t) => (t.id === id ? { ...t, ...input } : t)),
    }));
  }

  function eliminarTarjeta(id: string) {
    setState((prev) => ({ ...prev, tarjetasCredito: prev.tarjetasCredito.filter((t) => t.id !== id) }));
  }

  function agregarPrestamo(input: NewPrestamoInput) {
    setState((prev) => ({ ...prev, prestamos: [...prev.prestamos, { ...input, id: newId() }] }));
  }

  function actualizarPrestamo(id: string, input: NewPrestamoInput) {
    setState((prev) => ({
      ...prev,
      prestamos: prev.prestamos.map((p) => (p.id === id ? { ...p, ...input } : p)),
    }));
  }

  function eliminarPrestamo(id: string) {
    setState((prev) => ({ ...prev, prestamos: prev.prestamos.filter((p) => p.id !== id) }));
  }

  // Guardar un documento registra a su cliente: uno nuevo actualiza sus datos (son los vigentes);
  // editar uno viejo solo completa los que falten, para no pisar datos más nuevos.
  function agregarProforma(input: NewProformaInput) {
    setState((prev) => ({
      ...prev,
      proformas: [...prev.proformas, { ...input, id: newId() }],
      clientes: registrarCliente(prev.clientes, clienteDeProforma(input), newId, true),
    }));
  }

  function actualizarProforma(id: string, input: NewProformaInput) {
    setState((prev) => ({
      ...prev,
      proformas: prev.proformas.map((p) => (p.id === id ? { ...p, ...input } : p)),
      clientes: registrarCliente(prev.clientes, clienteDeProforma(input), newId, false),
    }));
  }

  function eliminarProforma(id: string) {
    setState((prev) => ({ ...prev, proformas: prev.proformas.filter((p) => p.id !== id) }));
  }

  function agregarEmpresa(input: DatosEmpresa): string {
    const id = newId();
    setState((prev) => ({ ...prev, empresas: [...prev.empresas, { ...input, id }] }));
    return id;
  }

  function actualizarEmpresa(id: string, input: Partial<DatosEmpresa>) {
    setState((prev) => ({ ...prev, empresas: prev.empresas.map((e) => (e.id === id ? { ...e, ...input, id } : e)) }));
  }

  /** Las proformas de la empresa eliminada no se borran: se muestran con la primera empresa que quede. */
  /** Crea la plantilla si su id no existe todavía, o la reemplaza. */
  function guardarPlantillaDocumento(plantilla: PlantillaDocumento) {
    setState((prev) => ({
      ...prev,
      plantillasDocumento: prev.plantillasDocumento.some((p) => p.id === plantilla.id)
        ? prev.plantillasDocumento.map((p) => (p.id === plantilla.id ? plantilla : p))
        : [...prev.plantillasDocumento, plantilla],
    }));
  }

  function eliminarPlantillaDocumento(id: string) {
    setState((prev) => ({
      ...prev,
      plantillasDocumento: prev.plantillasDocumento.filter((p) => p.id !== id),
      paquetesCotizacion: prev.paquetesCotizacion.map((q) => ({ ...q, plantillaIds: q.plantillaIds.filter((pid) => pid !== id) })),
    }));
  }

  function agregarPaqueteCotizacion(input: NewPaqueteCotizacionInput): string {
    const id = newId();
    setState((prev) => ({
      ...prev,
      paquetesCotizacion: [...prev.paquetesCotizacion, { ...input, id }],
      clientes: registrarCliente(prev.clientes, { nombre: input.entidad }, newId, false),
    }));
    return id;
  }

  function actualizarPaqueteCotizacion(id: string, input: NewPaqueteCotizacionInput) {
    setState((prev) => ({
      ...prev,
      paquetesCotizacion: prev.paquetesCotizacion.map((q) => (q.id === id ? { ...input, id } : q)),
      clientes: registrarCliente(prev.clientes, { nombre: input.entidad }, newId, false),
    }));
  }

  function agregarCliente(input: NewClienteInput): string {
    const id = newId();
    setState((prev) => ({ ...prev, clientes: [...prev.clientes, { ...input, id }] }));
    return id;
  }

  function actualizarCliente(id: string, input: NewClienteInput) {
    setState((prev) => ({ ...prev, clientes: prev.clientes.map((c): Cliente => (c.id === id ? { ...input, id } : c)) }));
  }

  /** Sus proformas y solicitudes no se tocan: guardan su propia copia de los datos del cliente. */
  function eliminarCliente(id: string) {
    setState((prev) => ({ ...prev, clientes: prev.clientes.filter((c) => c.id !== id) }));
  }

  function agregarSolicitudPago(input: NewSolicitudPagoInput): string {
    const id = newId();
    setState((prev) => ({
      ...prev,
      solicitudesPago: [...prev.solicitudesPago, { ...input, id }],
      clientes: registrarCliente(prev.clientes, clienteDeSolicitud(input), newId, true),
    }));
    return id;
  }

  function actualizarSolicitudPago(id: string, input: NewSolicitudPagoInput) {
    setState((prev) => ({
      ...prev,
      solicitudesPago: prev.solicitudesPago.map((s) => (s.id === id ? { ...input, id } : s)),
      clientes: registrarCliente(prev.clientes, clienteDeSolicitud(input), newId, false),
    }));
  }

  function eliminarSolicitudPago(id: string) {
    setState((prev) => ({ ...prev, solicitudesPago: prev.solicitudesPago.filter((s) => s.id !== id) }));
  }

  function alternarSolicitudPagada(id: string) {
    setState((prev) => ({
      ...prev,
      solicitudesPago: prev.solicitudesPago.map((s) => (s.id === id ? { ...s, pagada: !s.pagada } : s)),
    }));
  }

  function eliminarPaqueteCotizacion(id: string) {
    setState((prev) => ({ ...prev, paquetesCotizacion: prev.paquetesCotizacion.filter((q) => q.id !== id) }));
  }

  function eliminarEmpresa(id: string) {
    setState((prev) => ({ ...prev, empresas: prev.empresas.filter((e) => e.id !== id) }));
  }

  /**
   * Crea un Ingreso a partir del total de una proforma, en el mes que
   * corresponde a su fecha (no necesariamente el mes seleccionado), y se
   * cambia a ese mes para que el resultado sea visible de inmediato. Queda
   * como NO COBRADO: márcalo COBRADO cuando el cliente pague de verdad.
   */
  function agregarIngresoDesdeProforma(proforma: Proforma) {
    const monthKey = monthKeyOfIso(proforma.fecha);
    const detalle = normalizarDetalle(
      `Proforma ${proforma.numero}${proforma.clienteNombre ? ` - ${proforma.clienteNombre}` : ''}`,
    );
    updateMonth(monthKey, (month) => ({
      ...month,
      ingresos: [
        ...month.ingresos,
        {
          id: newId(),
          detalle,
          monto: totalProforma(proforma.items),
          fecha: proforma.fecha,
          fijo: false,
          estado: 'NO COBRADO',
        },
      ],
    }));
    setSelectedMonthKey(monthKey);
  }

  function agregarPresupuestoProyecto(input: NewPresupuestoProyectoInput) {
    setState((prev) => ({ ...prev, presupuestosProyecto: [...prev.presupuestosProyecto, { ...input, id: newId() }] }));
  }

  function actualizarPresupuestoProyecto(id: string, input: NewPresupuestoProyectoInput) {
    setState((prev) => ({
      ...prev,
      presupuestosProyecto: prev.presupuestosProyecto.map((p) => (p.id === id ? { ...p, ...input } : p)),
    }));
  }

  function eliminarPresupuestoProyecto(id: string) {
    setState((prev) => ({
      ...prev,
      presupuestosProyecto: prev.presupuestosProyecto.filter((p) => p.id !== id),
    }));
  }

  function actualizarPresupuestoMensual(presupuesto: PresupuestoMensual) {
    updateMonth(selectedMonthKey, (month) => ({ ...month, presupuesto }));
  }

  /** Crea un Ingreso por el monto total a cobrar del proyecto, en el mes seleccionado. Queda NO COBRADO. */
  function agregarIngresoDesdeProyecto(proyecto: PresupuestoProyecto) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: [
        ...month.ingresos,
        {
          id: newId(),
          detalle: normalizarDetalle(proyecto.nombre),
          monto: proyecto.montoTotal,
          fecha: todayIso(),
          fijo: false,
          estado: 'NO COBRADO',
        },
      ],
    }));
  }

  /** Crea un Egreso por cada costo del proyecto (con monto > 0), en el mes seleccionado. Quedan NO PAGADO. */
  function agregarEgresosDesdeProyecto(proyecto: PresupuestoProyecto) {
    const nuevos: Egreso[] = proyecto.costos
      .filter((c) => c.monto > 0)
      .map((c) => ({
        id: newId(),
        detalle: normalizarDetalle(`${proyecto.nombre}: ${c.nombre}`),
        monto: c.monto,
        fecha: todayIso(),
        tipo: 'NO FIJO',
        cuotasTotales: 1,
        cuotaActual: 0,
        accion: 'NO PAGADO',
        finalizado: false,
        ingresoId: null,
        tarjetaId: null,
        prestamoId: null,
      }));
    if (nuevos.length === 0) return;
    updateMonth(selectedMonthKey, (month) => ({ ...month, egresos: [...month.egresos, ...nuevos] }));
  }

  /** `valor` es el id de un Ingreso, `valorParaTarjeta(id)` para marcarlo a cargar a esa tarjeta, o null para quitar la asignación. */
  function asignarFuentePago(egresoId: string, valor: string | null) {
    const tarjetaId = valor ? tarjetaIdDesdeValor(valor) : null;
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      egresos: month.egresos.map((e) =>
        e.id === egresoId ? { ...e, ingresoId: tarjetaId ? null : valor, tarjetaId } : e,
      ),
    }));
  }

  function vaciarMes() {
    updateMonth(selectedMonthKey, (month) => ({ ...month, ingresos: [], egresos: [] }));
  }

  /** Elimina el mes seleccionado por completo (no solo sus datos). Siempre debe quedar al menos un mes. */
  function eliminarMes() {
    if (monthKeys.length <= 1) return;
    const index = monthKeys.indexOf(selectedMonthKey);
    const { [selectedMonthKey]: _eliminado, ...resto } = state.months;
    const clavesRestantes = sortedMonthKeys(Object.keys(resto));
    const nuevaSeleccion = clavesRestantes[Math.max(index - 1, 0)] ?? clavesRestantes[0];
    setState((prev) => ({ ...prev, months: resto }));
    setSelectedMonthKey(nuevaSeleccion);
  }

  function reemplazarEstado(nuevo: FinanceState) {
    setState(normalizarDetallesEstado(nuevo));
    const keys = sortedMonthKeys(Object.keys(nuevo.months));
    if (keys.length > 0) setSelectedMonthKey(keys[keys.length - 1]);
  }

  function importarFilas(ingresos: NewIngresoInput[], egresos: NewEgresoInput[]) {
    updateMonth(selectedMonthKey, (month) => ({
      ...month,
      ingresos: [
        ...month.ingresos,
        ...ingresos.map((i): Ingreso => ({ ...i, detalle: normalizarDetalle(i.detalle), id: newId() })),
      ],
      egresos: [
        ...month.egresos,
        ...egresos.map(
          (e): Egreso => ({
            ...e,
            detalle: normalizarDetalle(e.detalle),
            id: newId(),
            finalizado: esFinalizado(e.cuotasTotales, e.cuotaActual),
          }),
        ),
      ],
    }));
  }

  const value: FinanceContextValue = {
    state,
    monthKeys,
    selectedMonthKey,
    selectedMonth,
    cargando,
    errorCarga,
    errorGuardado,
    hayCambiosSinGuardar,
    migracionDisponible,
    confirmarMigracion,
    descartarMigracion,
    setSelectedMonthKey,
    crearMesSiguiente,
    agregarIngreso,
    actualizarIngreso,
    eliminarIngreso,
    agregarEgreso,
    actualizarEgreso,
    eliminarEgreso,
    alternarPagado,
    alternarCobrado,
    actualizarSaldoInicial,
    agregarTarjeta,
    actualizarTarjeta,
    eliminarTarjeta,
    agregarPrestamo,
    actualizarPrestamo,
    eliminarPrestamo,
    agregarProforma,
    actualizarProforma,
    eliminarProforma,
    agregarEmpresa,
    actualizarEmpresa,
    eliminarEmpresa,
    guardarPlantillaDocumento,
    eliminarPlantillaDocumento,
    agregarPaqueteCotizacion,
    actualizarPaqueteCotizacion,
    eliminarPaqueteCotizacion,
    agregarCliente,
    actualizarCliente,
    eliminarCliente,
    agregarSolicitudPago,
    actualizarSolicitudPago,
    eliminarSolicitudPago,
    alternarSolicitudPagada,
    agregarIngresoDesdeProforma,
    agregarPresupuestoProyecto,
    actualizarPresupuestoProyecto,
    eliminarPresupuestoProyecto,
    actualizarPresupuestoMensual,
    agregarIngresoDesdeProyecto,
    agregarEgresosDesdeProyecto,
    asignarFuentePago,
    reemplazarEstado,
    importarFilas,
    vaciarMes,
    eliminarMes,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance debe usarse dentro de FinanceProvider');
  return ctx;
}
