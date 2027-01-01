import { PERMANENT_ARCHES, TEMPORARY_ARCHES, isTemporaryTooth, isValidFdi } from './teeth';

/**
 * Hallazgos del odontograma según la NTS N.° 188-MINSA/DGIESP-2022 (spec 09).
 * Azul = buen estado o no patológico. Rojo = mal estado, temporal o patológico.
 */
export type FindingState = 'good' | 'bad';
export type Surface = 'V' | 'L' | 'M' | 'D' | 'O';

export interface Finding {
  id: string;
  code: FindingCode;
  tooth: string;
  /** Última pieza, en hallazgos que abarcan varias (prótesis, aparatos, diastema…). */
  to?: string;
  surfaces?: Surface[];
  /** Variante: sigla (MB, AM, CM…) o detalle (corona/raíz). */
  option?: string;
  /** Solo en `note`: lo escrito a mano y en qué recuadro (0 = el más cercano al diente). */
  text?: string;
  box?: number;
  /** Solo en `paint`: sectores pintados a mano (ver partsOf). */
  parts?: string[];
  state: FindingState;
}

interface FindingOption {
  value: string;
  label: string;
  /** Lo que va en el recuadro. Sin sigla, solo se dibuja. */
  sigla?: string;
}

export interface FindingDef {
  label: string;
  group: 'Frecuentes' | 'Restauración y prótesis' | 'Esmalte y desgaste' | 'Posición y erupción' | 'Forma y número' | 'Ortodoncia' | 'A mano';
  /** 'choose' = se pregunta buen o mal estado. */
  state: FindingState | 'choose';
  options?: FindingOption[];
  sigla?: string;
  surfaces?: boolean;
  /** range: desde/hasta · next: con la pieza vecina · arch: todo el maxilar. */
  span?: 'range' | 'next' | 'arch';
}

const o = (value: string, label: string): FindingOption => ({ value, label, sigla: value });

export const FINDINGS = {
  caries: { label: 'Caries', group: 'Frecuentes', state: 'bad', surfaces: true, options: [o('MB', 'Mancha blanca'), o('CE', 'En esmalte'), o('CD', 'En dentina'), o('CDP', 'Con compromiso de pulpa')] },
  restoration: {
    label: 'Restauración', group: 'Frecuentes', state: 'choose', surfaces: true,
    options: [o('R', 'Resina'), o('AM', 'Amalgama'), o('IV', 'Ionómero de vidrio'), o('IM', 'Incrustación metálica'), o('IE', 'Incrustación estética'), o('C', 'Carilla')],
  },
  absent: { label: 'Pieza ausente', group: 'Frecuentes', state: 'good', options: [o('DEX', 'Extraída por caries'), o('DAO', 'Por otras razones'), o('DNE', 'No erupcionada')] },
  crown: { label: 'Corona', group: 'Frecuentes', state: 'choose', options: [o('CM', 'Metálica'), o('CF', 'Fenestrada'), o('CMC', 'Metal cerámica'), o('CV', 'Veneer'), o('CLM', 'Libre de metal')] },
  pulp: { label: 'Tratamiento pulpar', group: 'Frecuentes', state: 'choose', options: [o('TC', 'De conductos'), o('PC', 'Pulpectomía'), o('PP', 'Pulpotomía')] },
  root: { label: 'Remanente radicular', group: 'Frecuentes', state: 'bad', sigla: 'RR' },
  fracture: { label: 'Fractura', group: 'Frecuentes', state: 'bad', options: [{ value: 'corona', label: 'Corona' }, { value: 'raiz', label: 'Raíz' }, { value: 'ambas', label: 'Corona y raíz' }] },
  mobility: { label: 'Movilidad', group: 'Frecuentes', state: 'bad', options: [o('M1', 'Grado 1'), o('M2', 'Grado 2'), o('M3', 'Grado 3')] },

  temp_restoration: { label: 'Restauración temporal', group: 'Restauración y prótesis', state: 'bad', surfaces: true },
  temp_crown: { label: 'Corona temporal', group: 'Restauración y prótesis', state: 'bad', sigla: 'CT' },
  post: { label: 'Espigo-muñón', group: 'Restauración y prótesis', state: 'choose' },
  implant: { label: 'Implante', group: 'Restauración y prótesis', state: 'choose', sigla: 'IMP' },
  fixed_prosthesis: { label: 'Prótesis fija', group: 'Restauración y prótesis', state: 'choose', span: 'range' },
  removable_prosthesis: { label: 'Prótesis removible', group: 'Restauración y prótesis', state: 'choose', span: 'range' },
  full_prosthesis: { label: 'Prótesis completa', group: 'Restauración y prótesis', state: 'choose', span: 'arch' },
  edentulous: { label: 'Edéntulo total', group: 'Restauración y prótesis', state: 'good', span: 'arch' },

  sealant: { label: 'Sellante', group: 'Esmalte y desgaste', state: 'choose' },
  deep_fissures: { label: 'Fosas y fisuras profundas', group: 'Esmalte y desgaste', state: 'good', sigla: 'FFP' },
  enamel_defect: { label: 'Defecto del esmalte', group: 'Esmalte y desgaste', state: 'bad', surfaces: true, options: [o('HP', 'Hipoplasia'), o('HM', 'Hipomineralización'), o('O', 'Opacidad'), o('D', 'Decoloración')] },
  worn: { label: 'Superficie desgastada', group: 'Esmalte y desgaste', state: 'bad', surfaces: true, sigla: 'DES' },

  position: { label: 'Posición', group: 'Posición y erupción', state: 'good', options: [o('M', 'Mesializada'), o('D', 'Distalizada'), o('V', 'Vestibularizada'), o('P', 'Palatinizada'), o('L', 'Lingualizada')] },
  rotated: { label: 'Giroversión', group: 'Posición y erupción', state: 'good', options: [{ value: 'mesial', label: 'Hacia mesial' }, { value: 'distal', label: 'Hacia distal' }] },
  erupting: { label: 'En erupción', group: 'Posición y erupción', state: 'good' },
  impacted: { label: 'Impactación', group: 'Posición y erupción', state: 'good', sigla: 'I' },
  extruded: { label: 'Extruida', group: 'Posición y erupción', state: 'good' },
  intruded: { label: 'Intruida', group: 'Posición y erupción', state: 'good' },
  ectopic: { label: 'Ectópica', group: 'Posición y erupción', state: 'good', sigla: 'E' },
  diastema: { label: 'Diastema', group: 'Posición y erupción', state: 'good', span: 'next' },
  transposition: { label: 'Transposición', group: 'Posición y erupción', state: 'good', span: 'next' },

  macrodontia: { label: 'Macrodoncia', group: 'Forma y número', state: 'good', sigla: 'MAC' },
  microdontia: { label: 'Microdoncia', group: 'Forma y número', state: 'good', sigla: 'MIC' },
  peg: { label: 'En clavija', group: 'Forma y número', state: 'good' },
  gemination: { label: 'Geminación', group: 'Forma y número', state: 'good' },
  fusion: { label: 'Fusión', group: 'Forma y número', state: 'good', span: 'next' },
  supernumerary: { label: 'Supernumeraria', group: 'Forma y número', state: 'good', span: 'next' },

  fixed_ortho: { label: 'Aparato fijo', group: 'Ortodoncia', state: 'choose', span: 'range' },
  removable_ortho: { label: 'Aparato removible', group: 'Ortodoncia', state: 'choose', span: 'arch' },

  /** Texto libre en un recuadro. No sale en la lista de hallazgos: se escribe tocando el recuadro. */
  note: { label: 'Recuadro', group: 'A mano', state: 'choose' },
  /** Sectores pintados a mano. Uno por pieza y color. */
  paint: { label: 'Pintado', group: 'A mano', state: 'choose' },
} satisfies Record<string, FindingDef>;

export type FindingCode = keyof typeof FINDINGS;
export const FINDING_CODES = Object.keys(FINDINGS) as FindingCode[];
export const findingDef = (code: FindingCode): FindingDef => FINDINGS[code];

/** Fila de piezas (de izquierda a derecha en el gráfico) a la que pertenece una pieza. */
export function rowOf(tooth: string): string[] {
  const arch = (isTemporaryTooth(tooth) ? TEMPORARY_ARCHES : PERMANENT_ARCHES).find((a) => a.right.includes(tooth) || a.left.includes(tooth));
  return arch ? [...arch.right, ...arch.left] : [];
}

/** Superior = cuadrantes 1, 2, 5 y 6. */
export const isUpper = (tooth: string) => /^[1256]/.test(tooth);
/** Lado izquierdo del gráfico = derecha del paciente. */
export const isChartLeft = (tooth: string) => /^[1458]/.test(tooth);
export const isMolar = (tooth: string) => (isTemporaryTooth(tooth) ? /[45]$/ : /[678]$/).test(tooth);
export const isAnterior = (tooth: string) => /[123]$/.test(tooth);

export function surfaceLabel(s: Surface, tooth: string): string {
  return { V: 'Vestibular', L: isUpper(tooth) ? 'Palatina' : 'Lingual', M: 'Mesial', D: 'Distal', O: isAnterior(tooth) ? 'Incisal' : 'Oclusal' }[s];
}

/** Cara que ocupa cada lado del cuadro según el cuadrante. */
export function surfaceAt(side: 'top' | 'bottom' | 'left' | 'right' | 'center', tooth: string): Surface {
  if (side === 'center') return 'O';
  if (side === 'top') return isUpper(tooth) ? 'V' : 'L';
  if (side === 'bottom') return isUpper(tooth) ? 'L' : 'V';
  return (side === 'right') === isChartLeft(tooth) ? 'M' : 'D';
}

/** Piezas que abarca un hallazgo, en el orden del gráfico. */
export function teethOf(f: Pick<Finding, 'tooth' | 'to'>): string[] {
  if (!f.to) return [f.tooth];
  const row = rowOf(f.tooth);
  const [a, b] = [row.indexOf(f.tooth), row.indexOf(f.to)].sort((x, y) => x - y) as [number, number];
  return a < 0 ? [f.tooth] : row.slice(a, b + 1);
}

/** Piezas vecinas dentro de la misma fila. */
export function neighbors(tooth: string): string[] {
  const row = rowOf(tooth);
  const i = row.indexOf(tooth);
  return [row[i - 1], row[i + 1]].filter((t): t is string => Boolean(t));
}

export function siglaOf(f: Finding): string | null {
  const def = findingDef(f.code);
  return def.sigla ?? def.options?.find((x) => x.value === f.option)?.sigla ?? null;
}

/** Siglas para los recuadros de una pieza. Los hallazgos de varias piezas solo se dibujan. */
export function siglasOf(findings: Finding[], tooth: string): { text: string; state: FindingState }[] {
  return findings.flatMap((f) => {
    const text = f.to ? null : f.tooth === tooth ? siglaOf(f) : null;
    return text ? [{ text, state: f.state }] : [];
  });
}

/** "Caries en dentina · Oclusal, Mesial" */
export function describeFinding(f: Finding): string {
  if (f.code === 'note') return `Recuadro: ${f.text}`;
  if (f.code === 'paint') return `Pintado de ${f.state === 'good' ? 'azul' : 'rojo'}: ${(f.parts ?? []).map((p) => partLabel(p, f.tooth)).join(', ')}`;
  const def = findingDef(f.code);
  const opt = def.options?.find((x) => x.value === f.option);
  const parts = [
    `${def.label}${opt ? `: ${opt.label.toLowerCase()}` : ''}${siglaOf(f) ? ` (${siglaOf(f)})` : ''}`,
    f.to ? `piezas ${f.tooth} a ${f.to}` : null,
    f.surfaces?.length ? f.surfaces.map((s) => surfaceLabel(s, f.tooth)).join(', ') : null,
    def.state === 'choose' ? (f.state === 'good' ? 'buen estado' : 'mal estado') : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

export const NOTE_MAX = 6;
/** Recuadros por pieza: 2 en permanentes, 1 en temporales. */
export const boxCount = (tooth: string) => (isTemporaryTooth(tooth) ? 1 : 2);

export interface BoxNote {
  tooth: string;
  box: number;
  /** Vacío = borrar lo escrito. */
  text: string;
  state: FindingState;
}

/** Escribe, reemplaza o borra el texto de un recuadro. */
export function setBoxNote(list: Finding[], n: BoxNote): Finding[] {
  const rest = list.filter((f) => !(f.code === 'note' && f.tooth === n.tooth && f.box === n.box));
  const text = n.text.trim();
  return text ? [...rest, { id: `n${n.tooth}-${n.box}`, code: 'note', tooth: n.tooth, box: n.box, text, state: n.state }] : rest;
}

export function rootCount(tooth: string): number {
  if (isMolar(tooth)) return isUpper(tooth) ? 3 : 2;
  return tooth === '14' || tooth === '24' ? 2 : 1;
}

/** Divisiones del centro: 1 en anteriores, 2 en premolares (V/L) y 4 en molares (MV, DV, ML, DL). */
export function centerParts(tooth: string): string[] {
  if (isAnterior(tooth)) return ['O'];
  return isMolar(tooth) ? ['OMV', 'ODV', 'OML', 'ODL'] : ['OV', 'OL'];
}

/** Todos los sectores que se pueden pintar: caras, centro y raíces (R1… de izquierda a derecha en el gráfico). */
export function partsOf(tooth: string): string[] {
  return ['V', 'L', 'M', 'D', ...centerParts(tooth), ...Array.from({ length: rootCount(tooth) }, (_, i) => `R${i + 1}`)];
}

export function partLabel(part: string, tooth: string): string {
  if (part.startsWith('R')) return rootCount(tooth) === 1 ? 'Raíz' : `Raíz ${part.slice(1)}`;
  if (part.length === 1) return surfaceLabel(part as Surface, tooth);
  const side = part.endsWith('V') ? 'vestibular' : isUpper(tooth) ? 'palatina' : 'lingual';
  return `Oclusal ${part.length === 3 ? (part[1] === 'M' ? 'mesio' : 'disto') : ''}${side}`;
}

export interface Paint {
  tooth: string;
  part: string;
  /** null = borrar. */
  state: FindingState | null;
}

export function paintOf(list: Finding[], tooth: string, part: string): FindingState | null {
  return list.find((f) => f.code === 'paint' && f.tooth === tooth && f.parts?.includes(part))?.state ?? null;
}

/** Pinta o borra un sector. */
export function setPaint(list: Finding[], { tooth, part, state }: Paint): Finding[] {
  const rest = list.filter((f) => !(f.code === 'paint' && f.tooth === tooth));
  const groups = (['good', 'bad'] as const).flatMap((s): Finding[] => {
    const before = list.find((f) => f.code === 'paint' && f.tooth === tooth && f.state === s)?.parts ?? [];
    const parts = [...before.filter((p) => p !== part), ...(s === state ? [part] : [])];
    return parts.length ? [{ id: `p${tooth}-${s}`, code: 'paint', tooth, parts, state: s }] : [];
  });
  return [...rest, ...groups];
}

/** Lo que se hace a mano sobre el gráfico. Desde Nueva visita se guarda como lista de cambios. */
export type Mark = ({ kind: 'note' } & BoxNote) | ({ kind: 'paint' } & Paint);

export const applyMark = (list: Finding[], m: Mark): Finding[] => (m.kind === 'note' ? setBoxNote(list, m) : setPaint(list, m));

const markKey = (m: Mark) => `${m.kind}-${m.tooth}-${m.kind === 'note' ? m.box : m.part}`;
/** Agrega un cambio; el último de cada recuadro o sector reemplaza al anterior. */
export const pushMark = (marks: Mark[], m: Mark): Mark[] => [...marks.filter((x) => markKey(x) !== markKey(m)), m];

/** Color que la norma da a una sigla, si no depende del estado (CD → rojo, DEX → azul). */
export function stateForSigla(text: string): FindingState | null {
  const states = new Set(
    FINDING_CODES.map(findingDef)
      .filter((d) => d.sigla === text || d.options?.some((x) => x.sigla === text))
      .map((d) => d.state),
  );
  const [only] = states;
  return states.size === 1 && only && only !== 'choose' ? only : null;
}

/** Contenido de cada recuadro: lo escrito a mano manda; las siglas ocupan los libres y el último junta el resto. */
export function boxesOf(findings: Finding[], tooth: string): { text: string; state: FindingState }[][] {
  const boxes = Array.from({ length: boxCount(tooth) }, (_, i) =>
    findings.filter((f) => f.code === 'note' && f.tooth === tooth && f.box === i).map((f) => ({ text: f.text ?? '', state: f.state })),
  );
  const free = boxes.filter((b) => !b.length);
  const siglas = siglasOf(findings, tooth);
  siglas.forEach((s, i) => (free[i] ?? free.at(-1) ?? boxes.at(-1)!).push(s));
  return boxes;
}

/** null = válido. Se usa en la pantalla y en el servidor. */
export function findingError(f: Finding): string | null {
  const def = FINDINGS[f.code] as FindingDef | undefined;
  if (!def) return 'Elige un hallazgo.';
  if (!isValidFdi(f.tooth)) return 'La pieza no es válida.';
  if (f.code === 'note') {
    if (!f.text?.trim() || f.text.length > NOTE_MAX) return `Escribe entre 1 y ${NOTE_MAX} caracteres en el recuadro.`;
    if (f.box === undefined || f.box < 0 || f.box >= boxCount(f.tooth)) return 'El recuadro no es válido.';
  } else if (f.code === 'paint') {
    const valid = partsOf(f.tooth);
    if (!f.parts?.length || new Set(f.parts).size !== f.parts.length || !f.parts.every((p) => valid.includes(p))) return 'El sector pintado no es válido.';
  } else if (f.text !== undefined || f.box !== undefined || f.parts !== undefined) return 'Este hallazgo no lleva texto ni sectores.';
  if (def.options ? !def.options.some((x) => x.value === f.option) : f.option !== undefined) return def.options ? 'Elige una opción.' : 'La opción no corresponde.';
  if (def.surfaces ? !f.surfaces?.length : Boolean(f.surfaces?.length)) return def.surfaces ? 'Marca al menos una cara del diente.' : 'Este hallazgo no lleva caras.';
  if (def.state !== 'choose' && f.state !== def.state) return 'El color no corresponde al hallazgo.';
  if (!def.span) return f.to ? 'Este hallazgo es de una sola pieza.' : null;
  const row = rowOf(f.tooth);
  if (!f.to || f.to === f.tooth || !row.includes(f.to)) return 'Elige hasta qué pieza llega.';
  if (def.span === 'next' && !neighbors(f.tooth).includes(f.to)) return 'Elige la pieza vecina.';
  if (def.span === 'arch' && teethOf(f).length !== row.length) return 'Este hallazgo abarca todo el maxilar.';
  return null;
}

/** Agrega un hallazgo; reemplaza el mismo hallazgo con la misma sigla en la misma pieza. */
export function addFinding(list: Finding[], f: Finding): Finding[] {
  const span = findingDef(f.code).span;
  const same = (x: Finding) =>
    x.code === f.code &&
    (span === 'arch' ? rowOf(x.tooth)[0] === rowOf(f.tooth)[0] : x.tooth === f.tooth && x.to === f.to) &&
    (!findingDef(f.code).surfaces || (x.option === f.option && x.state === f.state));
  return [...list.filter((x) => !same(x)), f];
}
