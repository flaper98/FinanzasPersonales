import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Bolsillo, Egreso, MonthData, TipoEgreso } from '../types';
import { dashboardTotals } from './calculations';
import { currentMonthKey, formatIsoDate, sortedMonthKeys, todayIso } from './monthUtils';

/** Regla 70/20/10: qué parte de los ingresos del mes va a cada bolsillo. */
export const REGLA: Record<Bolsillo, number> = { fijo: 0.7, gusto: 0.2, inversion: 0.1 };

export const BOLSILLOS: Bolsillo[] = ['fijo', 'gusto', 'inversion'];

export const NOMBRE_BOLSILLO: Record<Bolsillo, string> = {
  fijo: 'Gastos fijos',
  gusto: 'Gustos',
  inversion: 'Invertir',
};

/** S/ sin decimales cuando el monto es redondo, para que las frases se lean fácil. */
export function soles(n: number): string {
  const redondeado = Math.round(n * 100) / 100 || 0;
  const texto = Math.abs(redondeado).toLocaleString('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: Number.isInteger(redondeado) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return redondeado < 0 ? `− ${texto}` : texto;
}

// ---------- Clasificación automática ----------

/** Minúsculas y sin tildes, para comparar nombres de gastos. */
export function clave(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function palabras(lista: string): RegExp {
  return new RegExp(`\\b(${lista.trim().split(/\s*,\s*/).join('|')})\\b`);
}

const PRESTAMO = palabras('prestamos?, deudas?, creditos?, hipoteca, refinanciamiento');

const INVERSION = palabras(
  `invertir, inversion, inversiones, ahorros?, ahorrar, fondos? mutuos?, fondo de emergencia, acciones,
   bolsa de valores, cripto, criptomonedas?, bitcoin, ethereum, plazo fijo, deposito a plazo, terreno,
   cursos?, capacitacion, certificacion, diplomado, maestria`,
);

const BANCO = palabras(
  `cuotas?, letra, banco, mibanco, bcp, bbva, interbank, scotiabank, financiera, tarjetas?, visa, mastercard, amex,
   caja (?:arequipa|huancayo|piura|cusco|trujillo|sullana|ica|maynas|tacna)`,
);

const GUSTO = palabras(
  `netflix, spotify, disney, hbo, prime video, amazon prime, youtube, crunchyroll, paramount, streaming, suscripcion,
   cine, cineplanet, cinemark, teatro, conciertos?, entradas?, restaurantes?, restaurant, cenas?, salidas?, bar,
   discoteca, fiestas?, cumpleanos, cervezas?, chelas?, licor, tragos?, vino, viajes?, vacaciones, hotel, paseos?,
   playa, ropa, zapatillas, zapatos, casaca, polos?, reloj, perfume, juegos?, videojuegos?, playstation, xbox,
   nintendo, steam, regalos?, polleria, pollo a la brasa, pizzas?, hamburguesas?, kfc, mcdonalds, burger, chifa,
   ceviche, cevicheria, rappi, pedidosya, delivery, cafe, starbucks, helados?, postres?, antojos?, gustos?, hobby,
   peluqueria, barberia, spa, gimnasio, gym, apuestas?`,
);

const FIJO = palabras(
  `luz, electricidad, enel, electro\\w*, agua, sedapal, gas, internet, wifi, movistar, claro, entel, bitel, win,
   telefono, celular, plan, alquiler, renta, departamento, casa, cuarto, condominio, mantenimiento, mercado, comida,
   alimentos, alimentacion, viveres, supermercado, metro, plaza vea, tottus, wong, almuerzos?, desayunos?, menu,
   pasajes?, transporte, taxi, gasolina, combustible, grifo, peajes?, soat, seguros?, medicos?, medicinas?, farmacia,
   botica, salud, clinica, dentista, consulta, colegio, universidad, instituto, matricula, pension, utiles,
   impuestos?, sunat, arbitrios, predial, contador, hosting, dominio, servidor, sueldos?, planilla, limpieza,
   lavanderia, arroz, pan, leche, carne, verduras?, frutas?, huevos, reparacion, arreglo, repuestos?, tramites?, multas?,
   mama, mami, papa, papi, hijos?, hijas?, familia, padres`,
);

const SE_REPITE = palabras(
  `luz, electricidad, enel, agua, sedapal, gas, internet, wifi, movistar, claro, entel, bitel, win, telefono, plan,
   alquiler, renta, condominio, seguros?, colegio, universidad, pension, netflix, spotify, disney, hbo, prime video,
   amazon prime, youtube, crunchyroll, paramount, streaming, suscripcion, gimnasio, gym, hosting, contador`,
);

export interface Clasificacion {
  bolsillo: Bolsillo;
  /** false cuando no reconocí el gasto: conviene que el usuario diga qué es. */
  seguro: boolean;
}

type DatosClasificables = Pick<Egreso, 'detalle' | 'tipo'> & Partial<Pick<Egreso, 'bolsillo' | 'prestamoId'>>;

export type Clasificador = (egreso: DatosClasificables) => Clasificacion;

function clasificarPorTexto(detalle: string, tipo: TipoEgreso, esCuotaDePrestamo: boolean): Clasificacion {
  const texto = clave(detalle);
  if (esCuotaDePrestamo || PRESTAMO.test(texto)) return { bolsillo: 'fijo', seguro: true };
  if (INVERSION.test(texto)) return { bolsillo: 'inversion', seguro: true };
  if (BANCO.test(texto)) return { bolsillo: 'fijo', seguro: true };
  if (GUSTO.test(texto)) return { bolsillo: 'gusto', seguro: true };
  if (FIJO.test(texto)) return { bolsillo: 'fijo', seguro: true };
  // Sin pistas en el nombre: lo que se repite cada mes es un gasto fijo; lo demás se cuenta como gusto (lo más prudente).
  return tipo === 'FIJO' ? { bolsillo: 'fijo', seguro: true } : { bolsillo: 'gusto', seguro: false };
}

/**
 * Arma el clasificador de gastos. Manda lo que el usuario eligió en ese gasto; si no eligió nada, lo que
 * eligió antes para otro gasto con el mismo nombre (así aprende); y si no, lo que se deduce del nombre.
 */
export function crearClasificador(months: Record<string, MonthData>): Clasificador {
  const aprendido = new Map<string, Bolsillo>();
  for (const key of sortedMonthKeys(Object.keys(months))) {
    for (const e of months[key].egresos) {
      if (e.bolsillo) aprendido.set(clave(e.detalle), e.bolsillo);
    }
  }
  return (egreso) => {
    if (egreso.bolsillo) return { bolsillo: egreso.bolsillo, seguro: true };
    const previo = aprendido.get(clave(egreso.detalle));
    if (previo) return { bolsillo: previo, seguro: true };
    return clasificarPorTexto(egreso.detalle, egreso.tipo, Boolean(egreso.prestamoId));
  };
}

/** true si el nombre habla de un préstamo, un banco o una tarjeta. */
export function pareceDeuda(detalle: string): boolean {
  const texto = clave(detalle);
  return PRESTAMO.test(texto) || BANCO.test(texto);
}

export type Repeticion = 'no' | 'siempre' | 'cuotas';

/** Adivina si un gasto nuevo se repite cada mes (luz, Netflix), va por cuotas (préstamo) o es de una sola vez. */
export function sugerirRepeticion(detalle: string): Repeticion {
  const texto = clave(detalle);
  if (PRESTAMO.test(texto) || /\bcuotas?\b/.test(texto)) return 'cuotas';
  return SE_REPITE.test(texto) ? 'siempre' : 'no';
}

// ---------- Plan del mes ----------

export interface EstadoBolsillo {
  /** Lo que le toca según la regla (70%, 20% o 10% de los ingresos del mes). */
  limite: number;
  pagado: number;
  pendiente: number;
  /** pagado + pendiente. */
  usado: number;
  /** limite - usado. Negativo si se pasó. */
  queda: number;
}

export type MomentoMes = 'pasado' | 'actual' | 'futuro';

export interface PlanMes {
  momento: MomentoMes;
  ingresos: number;
  porCobrar: number;
  /** Dinero que hay ahora: monto inicial + cobrado - pagado. */
  tienes: number;
  /** Todo lo que falta pagar este mes. */
  porPagar: number;
  bolsillos: Record<Bolsillo, EstadoBolsillo>;
  /** Cuánto se pasaron los gastos fijos del 70% (0 si no se pasaron). */
  excesoFijos: number;
  /** El 20% de gustos, recortado si los gastos fijos ya se comieron una parte. */
  topeGustos: number;
  /** Lo que queda del tope de gustos en todo el mes, contando lo que falta cobrar. */
  gustosDelMes: number;
  /** Lo que falta apartar para llegar al 10%. */
  invertirFalta: number;
  /** Lo que se puede apartar hoy sin dejar pagos descubiertos. */
  invertirHoy: number;
  /** tienes - porPagar - invertirFalta: lo que sobra después de cumplir con todo. */
  libre: number;
  /** Lo que se puede gastar hoy en gustos: el menor entre `libre` y `gustosDelMes`. */
  gustosHoy: number;
  /** Días que quedan del mes contando hoy (el mes entero si todavía no empieza, 0 si ya pasó). */
  diasRestantes: number;
}

function momentoDe(key: string): MomentoMes {
  const actual = currentMonthKey();
  if (key === actual) return 'actual';
  return key < actual ? 'pasado' : 'futuro';
}

function diasRestantesDe(key: string, momento: MomentoMes): number {
  if (momento === 'pasado') return 0;
  const [anio, mes] = key.split('-').map(Number);
  const ultimoDia = new Date(anio, mes, 0).getDate();
  return momento === 'futuro' ? ultimoDia : ultimoDia - parseISO(todayIso()).getDate() + 1;
}

/** Aplica la regla 70/20/10 a un mes. `sinEgresoId` deja fuera un gasto (para simular su edición). */
export function planDelMes(month: MonthData, clasificar: Clasificador, sinEgresoId?: string): PlanMes {
  const egresos = sinEgresoId ? month.egresos.filter((e) => e.id !== sinEgresoId) : month.egresos;
  const totales = dashboardTotals({ ...month, egresos });
  const ingresos = totales.totalIngresos;

  const bolsillos = Object.fromEntries(
    BOLSILLOS.map((b) => {
      const limite = ingresos * REGLA[b];
      return [b, { limite, pagado: 0, pendiente: 0, usado: 0, queda: limite }];
    }),
  ) as Record<Bolsillo, EstadoBolsillo>;
  for (const e of egresos) {
    const b = bolsillos[clasificar(e).bolsillo];
    if (e.accion === 'PAGADO') b.pagado += e.monto;
    else b.pendiente += e.monto;
    b.usado += e.monto;
    b.queda -= e.monto;
  }

  const { fijo, gusto, inversion } = bolsillos;
  const despuesDeFijos = Math.max(ingresos - fijo.usado, 0);
  // Si los fijos se comen casi todo, la meta de inversión baja a lo que realmente queda.
  const metaInversion = Math.min(inversion.limite, despuesDeFijos);
  const topeGustos = Math.max(Math.min(gusto.limite, despuesDeFijos - Math.max(metaInversion, inversion.usado)), 0);
  const gustosDelMes = Math.max(topeGustos - gusto.usado, 0);
  const invertirFalta = Math.max(metaInversion - inversion.usado, 0);

  const tienes = totales.saldoReal;
  const porPagar = totales.montoPendiente;
  const libre = tienes - porPagar - invertirFalta;
  const momento = momentoDe(month.key);

  return {
    momento,
    ingresos,
    porCobrar: totales.montoPorCobrar,
    tienes,
    porPagar,
    bolsillos,
    excesoFijos: Math.max(-fijo.queda, 0),
    topeGustos,
    gustosDelMes,
    invertirFalta,
    invertirHoy: Math.min(invertirFalta, Math.max(tienes - porPagar, 0)),
    libre,
    gustosHoy: Math.max(Math.min(gustosDelMes, libre), 0),
    diasRestantes: diasRestantesDe(month.key, momento),
  };
}

// ---------- ¿Me alcanza para…? ----------

export interface Veredicto {
  nivel: 'si' | 'espera' | 'no';
  titulo: string;
  detalle: string;
}

/** Responde si conviene hacer un gasto hoy, y por qué, en palabras simples. */
export function evaluarGasto(plan: PlanMes, monto: number, bolsillo: Bolsillo): Veredicto {
  const sinComprometer = plan.tienes - plan.porPagar;

  if (plan.ingresos <= 0) {
    return {
      nivel: 'espera',
      titulo: 'Primero registra tus ingresos',
      detalle: 'Sin saber cuánto ganas este mes no puedo decirte si te alcanza.',
    };
  }

  if (bolsillo === 'gusto') {
    if (monto <= plan.gustosHoy) {
      const queda = plan.gustosHoy - monto;
      return {
        nivel: 'si',
        titulo: 'Sí, te alcanza',
        detalle:
          queda > 0
            ? `Después te quedarían ${soles(queda)} para gustos este mes.`
            : 'Con esto usas todo lo que tenías para gustos este mes.',
      };
    }
    if (monto <= plan.gustosDelMes) {
      const alcanzaAlCobrar = monto <= plan.libre + plan.porCobrar;
      return {
        nivel: 'espera',
        titulo: alcanzaAlCobrar ? 'Espera a cobrar' : 'Todavía no',
        detalle: `Entra en tus gustos del mes, pero hoy solo tienes ${soles(plan.gustosHoy)} libres. ${
          alcanzaAlCobrar
            ? `Te falta cobrar ${soles(plan.porCobrar)}.`
            : 'El resto lo necesitas para tus pagos y tu inversión.'
        }`,
      };
    }
    const alMes = plan.topeGustos;
    const meses = alMes > 0 ? Math.ceil(monto / alMes) : 0;
    return {
      nivel: 'no',
      titulo: 'Mejor no este mes',
      detalle: `${
        plan.gustosDelMes > 0
          ? `Te pasarías ${soles(monto - plan.gustosDelMes)} de lo que te queda para gustos.`
          : 'Ya no te queda nada para gustos este mes.'
      }${
        meses > 1
          ? ` Guardando tus gustos completos, lo pagarías sin apuros en ${meses} meses.`
          : meses === 1
            ? ' El próximo mes sí te entraría.'
            : ''
      }`,
    };
  }

  if (monto > sinComprometer) {
    return monto <= sinComprometer + plan.porCobrar
      ? {
          nivel: 'espera',
          titulo: 'Espera a cobrar',
          detalle: `Hoy tienes ${soles(Math.max(sinComprometer, 0))} sin comprometer. Te falta cobrar ${soles(plan.porCobrar)}.`,
        }
      : {
          nivel: 'no',
          titulo: 'No te alcanza',
          detalle: `Te faltarían ${soles(monto - sinComprometer - plan.porCobrar)} aunque cobres todo lo de este mes.`,
        };
  }

  if (bolsillo === 'fijo') {
    const { queda } = plan.bolsillos.fijo;
    return monto <= queda
      ? {
          nivel: 'si',
          titulo: 'Sí, te alcanza',
          detalle: `Después te quedarían ${soles(queda - monto)} para gastos fijos dentro de tu 70%.`,
        }
      : {
          nivel: 'espera',
          titulo: 'Solo si es necesario',
          detalle: `Te pasas ${soles(monto - Math.max(queda, 0))} de tu 70%. Si lo pagas, se descuenta de tus gustos.`,
        };
  }

  const llevas = plan.bolsillos.inversion.usado + monto;
  const { limite } = plan.bolsillos.inversion;
  return {
    nivel: 'si',
    titulo: 'Sí, buena decisión',
    detalle:
      llevas >= limite
        ? 'Con esto cumples tu 10% para invertir este mes.'
        : `Con esto llevas ${soles(llevas)} de tu meta de ${soles(limite)}.`,
  };
}

// ---------- Qué hacer ahora ----------

export type AccionPaso =
  | { tipo: 'cobrar'; id: string; etiqueta: string }
  | { tipo: 'pagar'; id: string; etiqueta: string }
  | { tipo: 'invertir'; monto: number; etiqueta: string }
  | { tipo: 'ver'; bolsillo?: Bolsillo; etiqueta: string };

export interface Paso {
  id: string;
  tono: 'urgente' | 'aviso' | 'info' | 'bien';
  titulo: string;
  detalle: string;
  accion?: AccionPaso;
}

const DIAS_AVISO = 7;
const MAX_PAGOS = 4;
const MAX_COBROS = 2;

function cuando(fecha: string): { dias: number; texto: string } {
  const dias = differenceInCalendarDays(parseISO(fecha), parseISO(todayIso()));
  if (dias < 0) return { dias, texto: `Venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}` };
  if (dias === 0) return { dias, texto: 'Vence hoy' };
  if (dias === 1) return { dias, texto: 'Vence mañana' };
  return { dias, texto: `Vence en ${dias} días` };
}

/** Lista ordenada de lo que conviene hacer ahora, de lo más urgente a lo menos. */
export function pasosDelMes(month: MonthData, plan: PlanMes, clasificar: Clasificador): Paso[] {
  const pasos: Paso[] = [];

  const cobros = month.ingresos.filter((i) => i.estado === 'NO COBRADO' && i.fecha && i.fecha <= todayIso());
  for (const i of cobros.slice(0, MAX_COBROS)) {
    pasos.push({
      id: `cobro-${i.id}`,
      tono: 'info',
      titulo: `¿Ya te pagaron ${i.detalle}?`,
      detalle: `${soles(i.monto)} con fecha ${formatIsoDate(i.fecha)}.`,
      accion: { tipo: 'cobrar', id: i.id, etiqueta: 'Sí, ya cobré' },
    });
  }

  const pagos = month.egresos
    .filter((e) => e.accion === 'NO PAGADO')
    .map((e) => ({ e, ...cuando(e.fecha) }))
    .filter((p) => p.dias <= DIAS_AVISO)
    .sort((a, b) => a.dias - b.dias);
  for (const { e, dias, texto } of pagos.slice(0, MAX_PAGOS)) {
    pasos.push({
      id: `pago-${e.id}`,
      tono: dias <= 0 ? 'urgente' : 'aviso',
      titulo: `${/^pagos?\b/i.test(e.detalle) ? '' : 'Paga '}${e.detalle}: ${soles(e.monto)}`,
      detalle: `${texto}.`,
      accion: { tipo: 'pagar', id: e.id, etiqueta: 'Ya lo pagué' },
    });
  }
  if (pagos.length > MAX_PAGOS) {
    const resto = pagos.slice(MAX_PAGOS);
    pasos.push({
      id: 'mas-pagos',
      tono: 'aviso',
      titulo: `Y ${resto.length} ${resto.length === 1 ? 'pago más' : 'pagos más'} por ${soles(resto.reduce((s, p) => s + p.e.monto, 0))}`,
      detalle: 'También vencen pronto o ya vencieron.',
      accion: { tipo: 'ver', etiqueta: 'Ver todos' },
    });
  }

  const falta = plan.porPagar - plan.tienes;
  if (falta > 0) {
    pasos.push(
      plan.porCobrar >= falta
        ? {
            id: 'falta',
            tono: 'aviso',
            titulo: `Hoy te faltan ${soles(falta)} para cubrir todos tus pagos`,
            detalle: `Se cubre cuando cobres los ${soles(plan.porCobrar)} que esperas. Paga primero lo que vence antes.`,
          }
        : {
            id: 'falta',
            tono: 'urgente',
            titulo: `Este mes no alcanza: faltarían ${soles(falta - plan.porCobrar)}`,
            detalle: 'Aunque cobres todo lo esperado. No hagas gastos nuevos y pide mover o partir algún pago.',
          },
    );
  }

  if (plan.excesoFijos > 0 && plan.ingresos > 0) {
    const mayor = month.egresos
      .filter((e) => clasificar(e).bolsillo === 'fijo')
      .sort((a, b) => b.monto - a.monto)[0];
    const pct = Math.round((plan.bolsillos.fijo.usado / plan.ingresos) * 100);
    pasos.push({
      id: 'exceso-fijos',
      tono: 'aviso',
      titulo: `Tus gastos fijos se pasaron ${soles(plan.excesoFijos)}`,
      detalle: `Son el ${pct}% de tus ingresos y lo sano es 70%.${
        mayor ? ` El más grande es ${mayor.detalle} (${soles(mayor.monto)}): empieza por ahí.` : ''
      }`,
      accion: { tipo: 'ver', bolsillo: 'fijo', etiqueta: 'Ver gastos fijos' },
    });
  }

  const excesoGustos = plan.bolsillos.gusto.usado - plan.topeGustos;
  if (plan.ingresos > 0 && excesoGustos > 0) {
    pasos.push({
      id: 'exceso-gustos',
      tono: 'aviso',
      titulo: `Ya te pasaste ${soles(excesoGustos)} en gustos`,
      detalle: 'Lo mejor es no gastar más en gustos hasta el próximo mes.',
      accion: { tipo: 'ver', bolsillo: 'gusto', etiqueta: 'Ver gustos' },
    });
  }

  if (plan.ingresos > 0 && plan.momento === 'actual') {
    if (plan.invertirFalta <= 0 && plan.bolsillos.inversion.usado > 0) {
      pasos.push({
        id: 'invertir',
        tono: 'bien',
        titulo: 'Ya apartaste tu dinero para invertir',
        detalle: `Llevas ${soles(plan.bolsillos.inversion.usado)} este mes.`,
      });
    } else if (plan.invertirHoy > 0) {
      pasos.push({
        id: 'invertir',
        tono: 'info',
        titulo: `Aparta ${soles(plan.invertirHoy)} para invertir`,
        detalle:
          plan.invertirHoy < plan.invertirFalta
            ? plan.porCobrar > 0
              ? `Es lo que puedes hoy. Los otros ${soles(plan.invertirFalta - plan.invertirHoy)}, cuando cobres.`
              : `Es lo que puedes sin tocar tus pagos. Tu meta era ${soles(plan.bolsillos.inversion.limite)}.`
            : 'Pásalo a otra cuenta apenas puedas, antes de gastarlo.',
        accion: { tipo: 'invertir', monto: plan.invertirHoy, etiqueta: 'Ya lo aparté' },
      });
    } else if (plan.invertirFalta > 0) {
      pasos.push({
        id: 'invertir',
        tono: 'info',
        titulo: 'Todavía no apartes para invertir',
        detalle: `Primero cubre tus pagos. Tu meta del mes es ${soles(plan.invertirFalta)}.`,
      });
    }
  }

  return pasos;
}

// ---------- Ideas para gastar ----------

export interface IdeaGasto {
  nombre: string;
  monto: number;
  /** true si sale de los gastos anteriores del usuario; false si es un reparto sugerido. */
  deTuHistorial: boolean;
  alcanza: boolean;
}

/**
 * En qué se puede gastar lo que hay para gustos: los gustos que el usuario más repite, con su monto promedio.
 * Si todavía no tiene historial, un reparto sencillo de lo disponible.
 */
export function ideasDeGasto(months: Record<string, MonthData>, plan: PlanMes, clasificar: Clasificador): IdeaGasto[] {
  const grupos = new Map<string, { nombre: string; suma: number; veces: number }>();
  for (const key of sortedMonthKeys(Object.keys(months))) {
    for (const e of months[key].egresos) {
      const c = clasificar(e);
      // Los que se repiten cada mes (Netflix, gimnasio) o siguen pendientes ya están contados como pagos.
      if (e.tipo === 'FIJO' || e.accion === 'NO PAGADO' || e.monto <= 0 || c.bolsillo !== 'gusto' || !c.seguro) continue;
      const id = clave(e.detalle);
      const grupo = grupos.get(id) ?? { nombre: e.detalle, suma: 0, veces: 0 };
      grupos.set(id, { nombre: e.detalle, suma: grupo.suma + e.monto, veces: grupo.veces + 1 });
    }
  }
  const historial = [...grupos.values()]
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 5)
    .map((g) => {
      const monto = g.suma / g.veces;
      return { nombre: g.nombre, monto, deTuHistorial: true, alcanza: monto <= plan.gustosHoy };
    });
  if (historial.length > 0) return historial.sort((a, b) => Number(b.alcanza) - Number(a.alcanza));
  if (plan.gustosHoy <= 0) return [];

  return [
    { nombre: 'Salir a comer o pasear', parte: 0.5 },
    { nombre: 'Ropa o algo para ti', parte: 0.3 },
    { nombre: 'Cine, juegos o streaming', parte: 0.2 },
  ].map(({ nombre, parte }) => ({
    nombre,
    monto: Math.floor(plan.gustosHoy * parte),
    deTuHistorial: false,
    alcanza: true,
  }));
}
