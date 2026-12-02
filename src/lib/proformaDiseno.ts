import type { DatosEmpresa, DisenoProforma, EstiloProforma, FuenteProforma, OpcionesProforma, Proforma } from '../types';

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
];

export function nombreDiseno(diseno: DisenoProforma): string {
  return DISENOS_PROFORMA.find((d) => d.valor === diseno)?.etiqueta ?? diseno;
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

/**
 * Con qué aspecto arranca una proforma nueva de una empresa:
 * 1. el que guardaste como predeterminado de esa empresa;
 * 2. si no hay, el de su última proforma;
 * 3. si la empresa todavía no tiene proformas, un diseño y un color que no use ninguna otra
 *    de tus empresas (así cada remitente sale distinto), con los textos de tu última proforma.
 */
export function estiloPredeterminado(empresaId: string, empresas: DatosEmpresa[], proformas: Proforma[]): EstiloProforma {
  const empresa = empresas.find((e) => e.id === empresaId);
  if (empresa?.estiloProforma) return estiloDeProforma(empresa.estiloProforma);
  const propia = ultimaProformaDe(empresaId, proformas);
  if (propia) return estiloDeProforma(propia);

  const usados = empresas
    .filter((e) => e.id !== empresaId)
    .map((e) => e.estiloProforma ?? ultimaProformaDe(e.id, proformas))
    .filter((e): e is EstiloProforma => !!e);
  const diseno = (DISENOS_PROFORMA.find((d) => !usados.some((u) => u.diseno === d.valor)) ?? DISENOS_PROFORMA[0]).valor;
  const colorAcento = (COLORES_ACENTO.find((c) => !usados.some((u) => u.colorAcento === c.valor)) ?? COLORES_ACENTO[0]).valor;
  const ultima = proformas[proformas.length - 1];
  const base = ultima ? estiloDeProforma(ultima) : ESTILO_PROFORMA_DEFAULT;
  return { ...base, diseno, colorAcento };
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
