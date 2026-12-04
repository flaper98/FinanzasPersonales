import type {
  DatosCarta,
  DatosEmpresa,
  DisenoProforma,
  EstiloProforma,
  FuenteProforma,
  OpcionesProforma,
  Proforma,
} from '../types';

export const OPCIONES_PROFORMA_DEFAULT: OpcionesProforma = {
  logo: true,
  contactoEmisor: true,
  atencionCliente: true,
  validez: true,
  introduccion: true,
  montoEnLetras: true,
  notas: true,
  datosBancarios: true,
  firma: true,
};

export const COLOR_ACENTO_DEFAULT = '#2563eb';

export const INTRODUCCION_DEFAULT =
  '<p>De nuestra consideración:</p><p>Por medio de la presente le hacemos llegar nuestra propuesta económica, de acuerdo con lo solicitado.</p>';

export const DISENOS_PROFORMA: { valor: DisenoProforma; etiqueta: string; descripcion: string }[] = [
  { valor: 'clasico', etiqueta: 'Clásico', descripcion: 'Formato SUNAT, blanco y negro' },
  { valor: 'moderno', etiqueta: 'Moderno', descripcion: 'Color, tarjetas y total destacado' },
  { valor: 'minimalista', etiqueta: 'Minimalista', descripcion: 'Mucho aire, líneas finas' },
  { valor: 'mecanografiado', etiqueta: 'Mecanografiado', descripcion: 'Letra de máquina y TOTAL en recuadro' },
  { valor: 'lateral', etiqueta: 'Lateral', descripcion: 'Barra de color con tus datos' },
  { valor: 'carta', etiqueta: 'Carta', descripcion: 'Carta a la entidad: asunto, ref. y datos del postor' },
];

/** El clásico y la carta van siempre en blanco y negro; los demás usan el color de acento. */
export function usaColor(diseno: DisenoProforma): boolean {
  return diseno !== 'clasico' && diseno !== 'carta';
}

/* ───────────── Diseño Carta (carta de cotización a una entidad) ───────────── */

export const CARTA_VACIA: DatosCarta = { nombreAnio: '', lugar: '', asunto: '', referencia: '', plazo: '', igv: '' };

/** Nombre oficial de cada año en el Perú, para la primera línea de la carta (se puede cambiar en cada una). */
export const NOMBRES_DE_ANIO: Record<number, string> = {
  2026: 'Año de la Esperanza y el Fortalecimiento de la Democracia',
};

export const INTRODUCCION_CARTA =
  '<p style="text-align:justify">Por medio de la presente me dirijo a Ud. para saludarlo cordialmente y a la vez hacerle llegar la Propuesta Económica para el “{{OBJETO}}”, el cual se describe en el siguiente cuadro:</p>';

export const NOTA_CARTA =
  '<p>*Mi representada cumple con el perfil y/o requisitos solicitados en los términos de referencia para realizar el servicio.</p>';

/** Datos que se pueden insertar en la presentación y las notas de una proforma con "+ Dato". */
export const VARIABLES_PROFORMA: { clave: string; descripcion: string }[] = [
  { clave: 'OBJETO', descripcion: 'Lo que cotizas (primera línea del primer ítem)' },
  { clave: 'ENTIDAD', descripcion: 'Cliente' },
  { clave: 'MONTO', descripcion: 'Total (S/ 10,882.15)' },
];

/**
 * Lugar, año, asunto, plazo e IGV con que arranca la carta de una proforma nueva: los de la última carta de
 * esa empresa (la referencia no, porque cambia en cada cotización). El nombre del año, el de la última carta
 * del mismo año o el oficial.
 */
export function cartaSugerida(empresaId: string, proformas: Proforma[], fecha: string): DatosCarta {
  const anio = Number(fecha.slice(0, 4));
  const conCarta = proformas.filter((p) => p.carta && (p.carta.lugar || p.carta.asunto || p.carta.nombreAnio));
  const propia = [...conCarta].reverse().find((p) => p.empresaId === empresaId)?.carta;
  const nombreAnio =
    [...conCarta].reverse().find((p) => Number(p.fecha.slice(0, 4)) === anio && p.carta.nombreAnio)?.carta.nombreAnio ??
    NOMBRES_DE_ANIO[anio] ??
    '';
  return {
    nombreAnio,
    lugar: propia?.lugar ?? '',
    asunto: propia?.asunto || 'COTIZACIÓN DE SERVICIO',
    referencia: '',
    plazo: propia?.plazo ?? '',
    igv: propia?.igv ?? '',
  };
}

export function nombreDiseno(diseno: DisenoProforma): string {
  return DISENOS_PROFORMA.find((d) => d.valor === diseno)?.etiqueta ?? diseno;
}

export function descripcionDiseno(diseno: DisenoProforma): string {
  return DISENOS_PROFORMA.find((d) => d.valor === diseno)?.descripcion ?? '';
}

export const FUENTES_PROFORMA: { valor: FuenteProforma; etiqueta: string; css: string }[] = [
  { valor: 'inter', etiqueta: 'Inter', css: "'Inter', system-ui, sans-serif" },
  { valor: 'poppins', etiqueta: 'Poppins', css: "'Poppins', system-ui, sans-serif" },
  { valor: 'montserrat', etiqueta: 'Montserrat', css: "'Montserrat', system-ui, sans-serif" },
  { valor: 'lato', etiqueta: 'Lato', css: "'Lato', system-ui, sans-serif" },
  { valor: 'lora', etiqueta: 'Lora (serif)', css: "'Lora', Georgia, serif" },
  { valor: 'merriweather', etiqueta: 'Merriweather (serif)', css: "'Merriweather', Georgia, serif" },
];

export function fuenteCss(fuente: FuenteProforma): string {
  return (FUENTES_PROFORMA.find((f) => f.valor === fuente) ?? FUENTES_PROFORMA[0]).css;
}

export function etiquetaFuente(fuente: FuenteProforma): string {
  return (FUENTES_PROFORMA.find((f) => f.valor === fuente) ?? FUENTES_PROFORMA[0]).etiqueta;
}

export const COLORES_ACENTO: { valor: string; etiqueta: string }[] = [
  { valor: '#2563eb', etiqueta: 'Azul' },
  { valor: '#1e3a8a', etiqueta: 'Azul marino' },
  { valor: '#0f766e', etiqueta: 'Verde azulado' },
  { valor: '#15803d', etiqueta: 'Verde' },
  { valor: '#b91c1c', etiqueta: 'Rojo' },
  { valor: '#9f1239', etiqueta: 'Vino' },
  { valor: '#c2410c', etiqueta: 'Naranja' },
  { valor: '#6d28d9', etiqueta: 'Morado' },
  { valor: '#334155', etiqueta: 'Grafito' },
];

export const OPCIONES_PROFORMA_ETIQUETAS: [keyof OpcionesProforma, string][] = [
  ['logo', 'Logo'],
  ['contactoEmisor', 'Mis datos de contacto'],
  ['atencionCliente', 'Atención / cargo del cliente'],
  ['validez', 'Validez'],
  ['introduccion', 'Texto de presentación'],
  ['montoEnLetras', 'Monto en letras'],
  ['notas', 'Términos y condiciones'],
  ['datosBancarios', 'Datos bancarios (forma de pago)'],
  ['firma', 'Firma'],
];

/** Mezcla un color hex con blanco; `peso` es cuánto del color queda (0.08 = un tinte muy suave). */
export function tinte(hex: string, peso: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#f1f5f9';
  const n = parseInt(m[1], 16);
  const canal = (c: number) => Math.round(c * peso + 255 * (1 - peso));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(canal);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Suma `dias` hábiles (lunes a viernes) a una fecha ISO y la devuelve en ISO. */
export function sumarDiasHabiles(iso: string, dias: number): string {
  const [y, mo, d] = iso.split('-').map(Number);
  const fecha = new Date(y, mo - 1, d);
  let restantes = dias;
  while (restantes > 0) {
    fecha.setDate(fecha.getDate() + 1);
    const dow = fecha.getDay();
    if (dow !== 0 && dow !== 6) restantes--;
  }
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}`;
}

/** Separa la descripción de un ítem en título (primera línea) y detalle (el resto), para mostrarlos con distinto peso. */
export function partesDescripcion(descripcion: string): { titulo: string; detalle: string } {
  const [titulo, ...resto] = descripcion.split('\n');
  return { titulo: titulo.trim(), detalle: resto.join('\n').trim() };
}

export const ESTILO_PROFORMA_DEFAULT: EstiloProforma = {
  diseno: 'moderno',
  fuente: 'inter',
  colorAcento: COLOR_ACENTO_DEFAULT,
  opciones: OPCIONES_PROFORMA_DEFAULT,
  introduccion: INTRODUCCION_DEFAULT,
  nota: '',
};

/** Solo el aspecto de una proforma (o de un estilo guardado), con las secciones completas por si faltan claves nuevas. */
export function estiloDeProforma(p: EstiloProforma): EstiloProforma {
  return {
    diseno: p.diseno,
    fuente: p.fuente,
    colorAcento: p.colorAcento,
    opciones: { ...OPCIONES_PROFORMA_DEFAULT, ...p.opciones },
    introduccion: p.introduccion,
    nota: p.nota,
  };
}

function ultimaProformaDe(empresaId: string, proformas: Proforma[]): Proforma | undefined {
  for (let i = proformas.length - 1; i >= 0; i--) if (proformas[i].empresaId === empresaId) return proformas[i];
  return undefined;
}

/** Igual aspecto a simple vista: mismo diseño, letra y color (el clásico no tiene color). */
export function mismoAspecto(
  a: Pick<EstiloProforma, 'diseno' | 'fuente' | 'colorAcento'>,
  b: Pick<EstiloProforma, 'diseno' | 'fuente' | 'colorAcento'>,
): boolean {
  return a.diseno === b.diseno && a.fuente === b.fuente && (!usaColor(a.diseno) || a.colorAcento === b.colorAcento);
}

/** De `opciones`, la primera de las que menos veces aparecen en `usadas`. */
function menosUsada<T>(opciones: T[], usadas: T[]): T {
  const veces = (o: T) => usadas.filter((u) => u === o).length;
  return opciones.reduce((mejor, o) => (veces(o) < veces(mejor) ? o : mejor), opciones[0]);
}

/**
 * El modelo de una empresa sin repetir el diseño de las demás (`usados`): conserva el suyo (el guardado o,
 * si no tiene, el de su última proforma) cuando ninguna otra lo usa; si no, recibe un diseño y un color libres,
 * manteniendo su letra, secciones y textos. Sin nada previo, toma los textos de tu última proforma.
 */
function modeloSinRepetir(
  empresaId: string,
  guardado: EstiloProforma | null,
  usados: EstiloProforma[],
  proformas: Proforma[],
): EstiloProforma {
  const propia = ultimaProformaDe(empresaId, proformas);
  const previo = guardado ? estiloDeProforma(guardado) : propia ? estiloDeProforma(propia) : null;
  if (previo && !usados.some((u) => u.diseno === previo.diseno)) return previo;

  const ultima = proformas[proformas.length - 1];
  const base = previo ?? (ultima ? estiloDeProforma(ultima) : ESTILO_PROFORMA_DEFAULT);
  const diseno = menosUsada(
    DISENOS_PROFORMA.map((d) => d.valor),
    usados.map((u) => u.diseno),
  );
  const coloresUsados = usados.filter((u) => usaColor(u.diseno)).map((u) => u.colorAcento);
  const colorAcento = coloresUsados.includes(base.colorAcento)
    ? menosUsada(
        COLORES_ACENTO.map((c) => c.valor),
        coloresUsados,
      )
    : base.colorAcento;
  return { ...base, diseno, colorAcento, ...textosPara(diseno, base) };
}

/**
 * Presentación y notas con que arranca una proforma de `diseno`: las del modelo si es del mismo tipo (carta u
 * otro diseño); si no, las estándar de ese tipo (la carta lleva su propio saludo y la nota del perfil).
 */
export function textosPara(diseno: DisenoProforma, modelo: EstiloProforma): Pick<EstiloProforma, 'introduccion' | 'nota'> {
  const esCarta = diseno === 'carta';
  if (esCarta === (modelo.diseno === 'carta')) return { introduccion: modelo.introduccion, nota: modelo.nota };
  return esCarta ? { introduccion: INTRODUCCION_CARTA, nota: NOTA_CARTA } : { introduccion: INTRODUCCION_DEFAULT, nota: '' };
}

/**
 * Le da a cada empresa su propio modelo de proforma, guardado en `estiloProforma`. En el orden en que las
 * registraste, la que tiene un diseño que ninguna anterior usa lo conserva; la que repite uno recibe otro
 * libre (con más empresas que diseños, el menos usado y otro color).
 */
export function asignarModelosPropios(empresas: DatosEmpresa[], proformas: Proforma[]): DatosEmpresa[] {
  const usados: EstiloProforma[] = [];
  return empresas.map((e) => {
    const modelo = modeloSinRepetir(e.id, e.estiloProforma, usados, proformas);
    usados.push(modelo);
    return { ...e, estiloProforma: modelo };
  });
}

/**
 * El modelo de proforma de una empresa (con qué aspecto, secciones y textos arranca cada proforma nueva):
 * el que tiene guardado o, para una empresa nueva, uno con un diseño que no use ninguna otra de tus empresas.
 */
export function estiloPredeterminado(empresaId: string, empresas: DatosEmpresa[], proformas: Proforma[]): EstiloProforma {
  const empresa = empresas.find((e) => e.id === empresaId);
  if (empresa?.estiloProforma) return estiloDeProforma(empresa.estiloProforma);
  const usados = empresas
    .filter((e) => e.id !== empresaId)
    .map((e) => e.estiloProforma ?? ultimaProformaDe(e.id, proformas))
    .filter((e): e is EstiloProforma => !!e);
  return modeloSinRepetir(empresaId, null, usados, proformas);
}

/** Proforma de muestra para ver cómo queda un diseño antes de usarlo. */
export function proformaDeEjemplo(estilo: EstiloProforma, empresaId: string, fecha: string): Proforma {
  return {
    ...estilo,
    id: 'ejemplo',
    numero: '001-' + fecha.slice(0, 4),
    fecha,
    validezDias: 15,
    tipo: 'productos',
    carta: {
      nombreAnio: NOMBRES_DE_ANIO[Number(fecha.slice(0, 4))] ?? '',
      lugar: 'Pucallpa',
      asunto: 'COTIZACIÓN DE SERVICIO',
      referencia: 'Solicitud de cotización N° 0001-' + fecha.slice(0, 4),
      plazo: '5 días calendarios',
      igv: '',
    },
    clienteNombre: 'Municipalidad Distrital de Ejemplo',
    clienteRuc: '20123456789',
    clienteContacto: 'Juan Pérez',
    clienteCargo: 'Jefe de Logística',
    empresaId,
    items: [
      {
        id: 'e1',
        descripcion: 'Mantenimiento de equipos de cómputo\nLimpieza interna, cambio de pasta térmica y actualización de software.',
        cantidad: 10,
        precioUnitario: 85,
      },
      {
        id: 'e2',
        descripcion: 'Instalación de red cableada\nCableado categoría 6 y configuración del router.',
        cantidad: 1,
        precioUnitario: 1200,
      },
      { id: 'e3', descripcion: 'Soporte técnico mensual', cantidad: 1, precioUnitario: 450 },
    ],
  };
}
