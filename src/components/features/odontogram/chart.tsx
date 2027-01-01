'use client';

import { Fragment, useId, type KeyboardEvent, type MouseEvent } from 'react';
import {
  boxesOf, isAnterior, isChartLeft, isMolar, isUpper, paintOf, rootCount, rowOf, surfaceAt, teethOf,
  type Finding, type FindingState, type Surface,
} from '@/lib/odontogram';
import { PERMANENT_ARCHES, TEMPORARY_ARCHES, isTemporaryTooth } from '@/lib/teeth';

/** Colores de la norma: solo azul y rojo; el gráfico, en negro. */
export const INK: Record<FindingState, string> = { good: '#1447c0', bad: '#d0191e' };

const CELL = 46;
const MID = 10;
const PAD = 8;
export const WIDTH = PAD * 2 + CELL * 16 + MID;
export const HEIGHT = 604;
const CENTER_X = WIDTH / 2;

export type Quadrant = 'sup-der' | 'sup-izq' | 'inf-der' | 'inf-izq';

const VIEW: Record<Quadrant, string> = {
  'sup-der': `0 0 ${CENTER_X} ${HEIGHT / 2}`,
  'sup-izq': `${CENTER_X} 0 ${CENTER_X} ${HEIGHT / 2}`,
  'inf-der': `0 ${HEIGHT / 2} ${CENTER_X} ${HEIGHT / 2}`,
  'inf-izq': `${CENTER_X} ${HEIGHT / 2} ${CENTER_X} ${HEIGHT / 2}`,
};

const ALL = [...PERMANENT_ARCHES, ...TEMPORARY_ARCHES].flatMap((a) => [...a.right, ...a.left]);

/** Medidas de una pieza. `out` = hacia dónde va la raíz (−1 arriba, 1 abajo). Lo inferior es espejo de lo superior. */
function geo(tooth: string) {
  const temp = isTemporaryTooth(tooth);
  const upper = isUpper(tooth);
  const y = (v: number) => (upper ? v : HEIGHT - v);
  const i = rowOf(tooth).indexOf(tooth) + (temp ? 3 : 0);
  return {
    temp,
    x: PAD + CELL * i + CELL / 2 + (i > 7 ? MID : 0),
    crownY: y(temp ? 264 : 179),
    apexY: y(temp ? 216 : 118),
    numberY: y(temp ? 291 : 98),
    lineY: y(temp ? 210 : 111),
    /** Recuadros, del más cercano al diente al más lejano. */
    boxes: (temp ? [68] : [42, 16]).map(y),
    half: temp ? 14 : 17,
    out: upper ? -1 : 1,
  };
}

const SIDES = ['top', 'bottom', 'left', 'right', 'center'] as const;

/** Las 5 caras dentro de un cuadro de lado 2h centrado en 0,0. */
function facePoints(side: (typeof SIDES)[number], h: number, anterior: boolean): string {
  const kx = h * 0.45;
  const ky = h * (anterior ? 0.2 : 0.45);
  return {
    top: `${-h},${-h} ${h},${-h} ${kx},${-ky} ${-kx},${-ky}`,
    bottom: `${-h},${h} ${h},${h} ${kx},${ky} ${-kx},${ky}`,
    left: `${-h},${-h} ${-kx},${-ky} ${-kx},${ky} ${-h},${h}`,
    right: `${h},${-h} ${kx},${-ky} ${kx},${ky} ${h},${h}`,
    center: `${-kx},${-ky} ${kx},${-ky} ${kx},${ky} ${-kx},${ky}`,
  }[side];
}

/** Sectores de la corona con su figura: 4 caras y el centro dividido según la pieza. */
function partPolygons(tooth: string, h: number): { part: string; points: string }[] {
  const anterior = isAnterior(tooth);
  const sides = SIDES.filter((s) => s !== 'center').map((s) => ({ part: surfaceAt(s, tooth) as string, points: facePoints(s, h, anterior) }));
  if (anterior) return [...sides, { part: 'O', points: facePoints('center', h, true) }];
  const k = h * 0.45;
  const rect = (x0: number, y0: number, x1: number, y1: number) => `${x0},${y0} ${x1},${y0} ${x1},${y1} ${x0},${y1}`;
  const center = (['top', 'bottom'] as const).flatMap((v) => {
    const [y0, y1] = v === 'top' ? [-k, 0] : [0, k];
    if (!isMolar(tooth)) return [{ part: `O${surfaceAt(v, tooth)}`, points: rect(-k, y0, k, y1) }];
    return (['left', 'right'] as const).map((x) => ({
      part: `O${surfaceAt(x, tooth)}${surfaceAt(v, tooth)}`,
      points: x === 'left' ? rect(-k, y0, 0, y1) : rect(0, y0, k, y1),
    }));
  });
  return [...sides, ...center];
}

function faceStyle(findings: Finding[], s: Surface) {
  const f = findings.filter((x) => x.surfaces?.includes(s)).at(-1);
  if (!f) return { fill: '#fff' };
  if (f.code === 'temp_restoration') return { fill: '#fff', stroke: INK.bad, strokeWidth: 2.6 };
  return { fill: INK[f.state], fillOpacity: f.code === 'worn' || f.code === 'enamel_defect' ? 0.35 : 0.92 };
}

/** Corona con sus caras. También se usa en grande para marcar caras en el panel. */
export function Crown({ tooth, h, findings, clip }: { tooth: string; h: number; findings: Finding[]; clip: string }) {
  const faces = SIDES.map((side) => ({ side, surface: surfaceAt(side, tooth) }))
    // Las caras con contorno rojo se dibujan al final para que no las tape la vecina.
    .sort((a, b) => Number(faceStyle(findings, a.surface).stroke !== undefined) - Number(faceStyle(findings, b.surface).stroke !== undefined));
  const rx = h * (isAnterior(tooth) ? 0.92 : 0.55);
  const k = h * 0.45;
  return (
    <>
      <clipPath id={clip}>
        <rect x={-h} y={-h} width={h * 2} height={h * 2} rx={rx} />
      </clipPath>
      <g clipPath={`url(#${clip})`} stroke="#111" strokeWidth={h > 30 ? 1.6 : 1}>
        {faces.map(({ side, surface }) => (
          <polygon key={side} pointerEvents="none" points={facePoints(side, h, isAnterior(tooth))} {...faceStyle(findings, surface)} />
        ))}
        {/* Sectores: lo pintado a mano, encima de los hallazgos. También reciben el toque. */}
        {partPolygons(tooth, h).map(({ part, points }) => {
          const paint = paintOf(findings, tooth, part);
          return <polygon key={part} data-part={part} data-surface={part[0]} points={points} fill={paint ? INK[paint] : 'transparent'} fillOpacity={paint ? 0.92 : undefined} />;
        })}
      </g>
      {/* Surcos: cruz en molares, línea en premolares. */}
      {isAnterior(tooth) ? null : (
        <path d={`M${-k},0 H${k}${isMolar(tooth) ? ` M0,${-k} V${k}` : ''}`} stroke="#111" strokeWidth={h > 30 ? 1.4 : 0.9} pointerEvents="none" />
      )}
      <rect x={-h} y={-h} width={h * 2} height={h * 2} rx={rx} fill="none" stroke="#111" strokeWidth={h > 30 ? 2 : 1.3} pointerEvents="none" />
    </>
  );
}

function RootShape({ tooth, h, base, apex, findings }: { tooth: string; h: number; base: number; apex: number; findings: Finding[] }) {
  const n = rootCount(tooth);
  const w = (h * 2 - 4) / n;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x0 = -h + 2 + w * i;
        // Segunda raíz de 14 y 24 (la mesial), punteada como en el formato.
        const dashed = (tooth === '14' && i === 1) || (tooth === '24' && i === 0);
        const paint = paintOf(findings, tooth, `R${i + 1}`);
        return <path key={i} data-part={`R${i + 1}`} d={`M${x0},${base} L${x0 + w / 2},${apex} L${x0 + w},${base}`} fill={paint ? INK[paint] : '#fff'} stroke="#111" strokeWidth={1.1} strokeLinejoin="round" strokeDasharray={dashed ? '2 2.5' : undefined} />;
      })}
    </>
  );
}

/** Símbolos de una sola pieza, en coordenadas de la pieza (0,0 = centro de la corona). */
function Symbols({ findings, h, out, apex, side }: { findings: Finding[]; h: number; out: number; apex: number; side: number }) {
  return (
    <g fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
      {findings.map((f) => {
        const c = INK[f.state];
        const edge = out * h;
        const bite = -out * (h + 3);
        switch (f.code) {
          case 'absent':
            return <path key={f.id} stroke={c} d={`M${-h},${-edge} L${h},${apex} M${h},${-edge} L${-h},${apex}`} />;
          case 'crown':
          case 'temp_crown':
            return <rect key={f.id} stroke={c} x={-h - 3} y={-h - 3} width={h * 2 + 6} height={h * 2 + 6} />;
          case 'pulp':
            return f.option === 'PP' ? (
              <rect key={f.id} stroke={c} fill={c} x={-4} y={-4} width={8} height={8} />
            ) : (
              <path key={f.id} stroke={c} d={`M0,${edge} L0,${apex + -out * 4}`} />
            );
          case 'post':
            return <path key={f.id} stroke={c} d={`M0,${out * 7} L0,${apex - out * 6} M-7,-7 H7 V7 H-7 Z`} />;
          case 'fracture': {
            const crown = `M${-h + 3},${h - 5} L${h - 3},${-h + 5}`;
            const root = `M${-h + 4},${edge + out * 6} L${h - 4},${edge + out * 22}`;
            return <path key={f.id} stroke={c} d={f.option === 'corona' ? crown : f.option === 'raiz' ? root : `${crown} ${root}`} />;
          }
          case 'sealant':
            return <path key={f.id} stroke={c} d={`M${-h * 0.4},-3 Q${-h * 0.2},5 0,0 T${h * 0.4},3`} />;
          case 'erupting': {
            const y0 = apex - out * 4;
            const step = (bite - y0) / 5;
            return (
              <path key={f.id} stroke={c}
                d={`M0,${y0} L6,${y0 + step} L-6,${y0 + step * 2} L6,${y0 + step * 3} L-6,${y0 + step * 4} L0,${bite} M-5,${bite + out * 5} L0,${bite} L5,${bite + out * 5}`} />
            );
          }
          case 'extruded':
          case 'intruded': {
            const near = bite;
            const far = -out * (h + 16);
            const [tip, back] = f.code === 'extruded' ? [far, near] : [near, far];
            const d = Math.sign(back - tip) * 5;
            return <path key={f.id} stroke={c} transform={`translate(${side},0)`} d={`M0,${back} L0,${tip} M-4,${tip + d} L0,${tip} L4,${tip + d}`} />;
          }
          case 'rotated': {
            // `side` no aplica: el sentido depende de hacia dónde queda mesial.
            const right = (f.option === 'mesial') === isChartLeft(f.tooth);
            const s = right ? 1 : -1;
            const y0 = -out * (h + 4);
            return <path key={f.id} stroke={c} d={`M${-s * 13},${y0} Q0,${y0 - out * 14} ${s * 13},${y0} M${s * 6},${y0 - out * 1} L${s * 13},${y0} L${s * 13},${y0 - out * 7}`} />;
          }
          default:
            return null;
        }
      })}
    </g>
  );
}

/** Hallazgos que abarcan varias piezas, en coordenadas del gráfico. */
function SpanSymbol({ f }: { f: Finding }) {
  const teeth = teethOf(f);
  const a = geo(teeth[0]!);
  const b = geo(teeth.at(-1)!);
  const [x1, x2, y, out] = [a.x, b.x, a.lineY, a.out];
  const mid = (x1 + x2) / 2;
  const box = (x: number) => `M${x - 6},${y - 6} h12 v12 h-12 Z M${x - 6},${y} h12 M${x},${y - 6} v12`;
  let d = '';
  switch (f.code) {
    case 'fixed_prosthesis':
      d = `M${x1},${y} H${x2} M${x1},${y} v${-out * 9} M${x2},${y} v${-out * 9}`;
      break;
    case 'removable_prosthesis':
    case 'full_prosthesis':
      d = `M${x1 - 18},${y - 2.5} H${x2 + 18} M${x1 - 18},${y + 2.5} H${x2 + 18}`;
      break;
    case 'edentulous':
      d = `M${x1 - 18},${a.crownY} H${x2 + 18}`;
      break;
    case 'fixed_ortho':
      d = `${box(x1)} ${box(x2)} M${x1 + 6},${y} H${x2 - 6}`;
      break;
    case 'removable_ortho': {
      const n = Math.round((x2 - x1) / 12);
      d = `M${x1},${y}` + Array.from({ length: n }, (_, i) => ` L${x1 + ((x2 - x1) * (i + 1)) / n},${y + (i % 2 ? 4 : -4)}`).join('');
      break;
    }
    case 'diastema':
      d = `M${mid - 7},${a.crownY - 12} q8,12 0,24 M${mid + 7},${a.crownY - 12} q-8,12 0,24`;
      break;
    case 'fusion':
      return (
        <g fill="none" stroke={INK[f.state]} strokeWidth={2}>
          <ellipse cx={x1 + 6} cy={a.numberY} rx={(x2 - x1) / 2 + 2} ry={10} />
          <ellipse cx={x2 - 6} cy={a.numberY} rx={(x2 - x1) / 2 + 2} ry={10} />
        </g>
      );
    case 'supernumerary':
      return (
        <g>
          <circle cx={mid} cy={a.apexY} r={9} fill="#fff" stroke={INK[f.state]} strokeWidth={2} />
          <text x={mid} y={a.apexY} fill={INK[f.state]} fontSize={12} fontWeight={800} textAnchor="middle" dominantBaseline="central">S</text>
        </g>
      );
    case 'transposition': {
      const [near, far] = [a.numberY - 9, a.numberY + 9];
      d = `M${x1},${near} C${mid},${near} ${mid},${far} ${x2},${far} m-6,-4 l6,4 l-6,4 M${x2},${near} C${mid},${near} ${mid},${far} ${x1},${far} m6,-4 l-6,4 l6,4`;
      break;
    }
    default:
      return null;
  }
  return <path d={d} fill="none" stroke={INK[f.state]} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />;
}

/** Una pieza completa: raíz, corona y símbolos, con 0,0 en el centro de la corona. */
function Figure({ tooth, findings, clip }: { tooth: string; findings: Finding[]; clip: string }) {
  const g = geo(tooth);
  const apex = g.apexY - g.crownY;
  return (
    <>
      <RootShape tooth={tooth} h={g.half} base={g.out * (g.half - 2)} apex={apex} findings={findings} />
      <Crown tooth={tooth} h={g.half} findings={findings} clip={clip} />
      <Symbols findings={findings} h={g.half} out={g.out} apex={apex} side={g.temp ? 17 : 0} />
    </>
  );
}

/** Una pieza en grande, para pintar con el dedo. */
export function ToothFigure({ tooth, findings, onPart, className }: { tooth: string; findings: Finding[]; onPart: (part: string) => void; className?: string }) {
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = geo(tooth);
  const apex = g.apexY - g.crownY;
  const top = Math.min(apex, -g.half) - 3;
  const height = Math.abs(apex) + g.half + 6;
  return (
    <svg
      viewBox={`-24 ${top} 48 ${height}`}
      role="group"
      aria-label={`Pieza ${tooth} en grande`}
      className={className}
      onClick={(e) => {
        const part = e.target instanceof Element ? e.target.getAttribute('data-part') : null;
        if (part) onPart(part);
      }}
    >
      <Figure tooth={tooth} findings={findings.filter((f) => f.tooth === tooth && !f.to)} clip={clip} />
    </svg>
  );
}

function Boxes({ tooth, findings, onBox }: { tooth: string; findings: Finding[]; onBox?: (tooth: string, box: number) => void }) {
  const g = geo(tooth);
  const rows = boxesOf(findings, tooth);
  return (
    <>
      {g.boxes.map((cy, i) => {
        const text = rows[i]!;
        const chars = text.reduce((n, s) => n + s.text.length + 1, -1);
        return (
          <g
            key={cy}
            {...(onBox
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-label': `Recuadro ${i + 1} de la pieza ${tooth}${text.length ? `: ${text.map((s) => s.text).join(' ')}` : ''}`,
                  onClick: () => onBox(tooth, i),
                  onKeyDown: (e: KeyboardEvent) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    onBox(tooth, i);
                  },
                  className: 'cursor-pointer outline-none [&:focus-visible>rect]:fill-brand-500/25 [&:hover>rect]:fill-brand-500/15',
                }
              : {})}
          >
            <rect x={g.x - CELL / 2} y={cy - 12} width={CELL} height={24} fill="#fff" stroke="#111" strokeWidth={1.2} />
            {text.length ? (
              <text x={g.x} y={cy} fontSize={Math.min(14, 60 / Math.max(chars, 1))} fontWeight={800} textAnchor="middle" dominantBaseline="central">
                {text.map((s, k) => (
                  <tspan key={k} fill={INK[s.state]}>
                    {k ? ' ' : ''}
                    {s.text}
                  </tspan>
                ))}
              </text>
            ) : null}
          </g>
        );
      })}
    </>
  );
}

export interface OdontogramChartProps {
  findings: Finding[];
  /** Muestra solo un cuadrante (pantallas angostas). */
  quadrant?: Quadrant;
  /** Sin esto, el gráfico es de solo lectura. */
  onPick?: (tooth: string, surface: Surface | null, part: string | null) => void;
  /** Tocar un recuadro para escribir en él (0 = el más cercano al diente). */
  onBox?: (tooth: string, box: number) => void;
  /** Piezas elegidas (al registrar un tratamiento). */
  selected?: string[];
  className?: string;
}

/** Odontograma con el formato de la norma: recuadros, piezas permanentes y temporales. */
export function OdontogramChart({ findings, quadrant, onPick, onBox, selected, className }: OdontogramChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shown = quadrant
    ? ALL.filter((t) => (quadrant.startsWith('sup') ? isUpper(t) : !isUpper(t)) && (quadrant.endsWith('der') ? isChartLeft(t) : !isChartLeft(t)))
    : ALL;

  return (
    <svg
      viewBox={quadrant ? VIEW[quadrant] : `0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label="Odontograma"
      className={className}
      style={{ fontFamily: 'inherit', userSelect: 'none' }}
    >
      <path d={`M${CENTER_X},2 V${HEIGHT - 2}`} stroke="#111" strokeWidth={2.4} />
      <path d={`M${PAD + CELL * 2.5},${HEIGHT / 2} H${WIDTH - PAD - CELL * 2.5}`} stroke="#111" strokeWidth={1.6} />
      {shown.map((tooth) => {
        const g = geo(tooth);
        const own = findings.filter((f) => f.tooth === tooth && !f.to);
        const count = findings.filter((f) => teethOf(f).includes(tooth)).length;
        const pick = (e: MouseEvent | KeyboardEvent) => {
          const el = e.target instanceof Element ? e.target : null;
          onPick?.(tooth, (el?.getAttribute('data-surface') as Surface | null) ?? null, el?.getAttribute('data-part') ?? null);
        };
        const top = Math.min(g.numberY, g.crownY, g.apexY) - 14;
        const bottom = Math.max(g.numberY, g.crownY, g.apexY) + (g.temp ? 14 : 20);
        return (
          <Fragment key={tooth}>
            <Boxes tooth={tooth} findings={own} onBox={onBox} />
            <g
              {...(onPick
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': `Pieza ${tooth}${count ? `, ${count} ${count === 1 ? 'hallazgo' : 'hallazgos'}` : ''}`,
                    'aria-pressed': selected ? selected.includes(tooth) : undefined,
                    onClick: pick,
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      pick(e);
                    },
                    className: 'cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-brand-500 [&:focus-visible>rect:first-child]:stroke-[3px] [&:hover>rect:first-child]:fill-brand-500/15',
                  }
                : { 'aria-hidden': true })}
            >
              <rect x={g.x - CELL / 2 + 1} y={top} width={CELL - 2} height={bottom - top} rx={8} {...(selected?.includes(tooth) ? { fill: 'var(--color-brand-500)', fillOpacity: 0.28, stroke: 'var(--color-brand-700)', strokeWidth: 2.4 } : { fill: 'transparent' })} />
              <text x={g.x} y={g.numberY} fontSize={14} fontWeight={700} fill="#111" textAnchor="middle" dominantBaseline="central">
                {tooth}
              </text>
              {own.map((f) =>
                f.code === 'gemination' ? (
                  <circle key={f.id} cx={g.x} cy={g.numberY} r={12} fill="none" stroke={INK[f.state]} strokeWidth={2} />
                ) : f.code === 'peg' ? (
                  <path key={f.id} d={`M${g.x},${g.numberY - 15} l17,25 h-34 Z`} fill="none" stroke={INK[f.state]} strokeWidth={2} strokeLinejoin="round" />
                ) : null,
              )}
              <g transform={`translate(${g.x},${g.crownY})`}>
                <Figure tooth={tooth} findings={own} clip={`${uid}-${tooth}`} />
              </g>
            </g>
          </Fragment>
        );
      })}
      <g pointerEvents="none">
        {findings.filter((f) => f.to).map((f) => <SpanSymbol key={f.id} f={f} />)}
      </g>
    </svg>
  );
}
