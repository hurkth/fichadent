import { describe, expect, it } from 'vitest';
import { FINDINGS, FINDING_CODES, addFinding, applyMark, partLabel, partsOf, paintOf, pushMark, setPaint, stateForSigla, type Mark, boxesOf, findingDef, findingError, neighbors, setBoxNote, siglasOf, surfaceAt, teethOf, type Finding } from '../odontogram';
import { marksSchema, odontogramSchema } from '../schemas/odontogram';

const f = (x: Partial<Finding>): Finding => ({ id: 'a', code: 'caries', tooth: '16', state: 'bad', ...x });
const caries = f({ option: 'CD', surfaces: ['O'] });

describe('odontograma (NTS 188)', () => {
  it('siglas de la norma', () => {
    const siglas = (c: keyof typeof FINDINGS) => findingDef(c).options?.map((x) => x.sigla);
    expect(siglas('caries')).toEqual(['MB', 'CE', 'CD', 'CDP']);
    expect(siglas('absent')?.sort()).toEqual(['DAO', 'DEX', 'DNE']);
    expect(siglas('crown')).toEqual(['CM', 'CF', 'CMC', 'CV', 'CLM']);
    expect(FINDING_CODES.length).toBeGreaterThan(30);
  });

  it('mesial mira siempre a la línea media', () => {
    expect([surfaceAt('right', '16'), surfaceAt('left', '26'), surfaceAt('left', '36'), surfaceAt('right', '46')]).toEqual(['M', 'M', 'M', 'M']);
    expect([surfaceAt('top', '16'), surfaceAt('bottom', '46'), surfaceAt('bottom', '16'), surfaceAt('top', '46')]).toEqual(['V', 'V', 'L', 'L']);
  });

  it('piezas que abarca y vecinas, cruzando la línea media', () => {
    expect(teethOf({ tooth: '22', to: '12' })).toEqual(['12', '11', '21', '22']);
    expect(neighbors('11')).toEqual(['12', '21']);
    expect(neighbors('18')).toEqual(['17']);
  });

  it('valida lo que falta o no corresponde', () => {
    expect(findingError(caries)).toBeNull();
    expect(findingError(f({ option: 'CD' }))).toMatch(/cara/);
    expect(findingError(f({ surfaces: ['O'] }))).toMatch(/opción/);
    expect(findingError({ ...caries, state: 'good' })).toMatch(/color/);
    expect(findingError({ ...caries, tooth: '19' })).toMatch(/pieza/);
    expect(findingError(f({ code: 'fixed_prosthesis', to: '55' }))).toMatch(/pieza/);
    expect(findingError(f({ code: 'diastema', state: 'good', tooth: '11', to: '13' }))).toMatch(/vecina/);
    expect(findingError(f({ code: 'edentulous', state: 'good', tooth: '18', to: '28' }))).toBeNull();
  });

  it('el servidor rechaza lo mismo', () => {
    const input = (findings: unknown[]) => odontogramSchema.safeParse({ findings, specifications: ' ', observations: '' });
    expect(input([caries]).success).toBe(true);
    expect(input([{ ...caries, option: 'XX' }]).success).toBe(false);
    expect(input([{ ...caries, code: 'inventado' }]).success).toBe(false);
  });

  it('no duplica el mismo hallazgo y junta las siglas de la pieza', () => {
    const am = f({ id: 'b', code: 'restoration', option: 'AM', surfaces: ['D'], state: 'good' });
    const list = addFinding(addFinding([caries], am), { ...caries, id: 'c', surfaces: ['M'] });
    expect(list.map((x) => x.id)).toEqual(['b', 'c']);
    expect(siglasOf(list, '16')).toEqual([{ text: 'AM', state: 'good' }, { text: 'CD', state: 'bad' }]);
    expect(siglasOf(list, '17')).toEqual([]);
  });

  it('texto a mano en los recuadros', () => {
    let list = setBoxNote([caries], { tooth: '16', box: 0, text: ' X1 ', state: 'good' });
    // Lo escrito queda en su recuadro y la sigla pasa al libre.
    expect(boxesOf(list, '16').map((b) => b.map((x) => x.text))).toEqual([['X1'], ['CD']]);
    list = setBoxNote(list, { tooth: '16', box: 0, text: 'Z', state: 'bad' });
    expect(list.filter((x) => x.code === 'note')).toHaveLength(1);
    expect(list.every((x) => findingError(x) === null)).toBe(true);
    expect(setBoxNote(list, { tooth: '16', box: 0, text: '', state: 'good' })).toEqual([caries]);
    expect(odontogramSchema.safeParse({ findings: list, specifications: '', observations: '' }).success).toBe(true);
    const ok = (n: object) => marksSchema.safeParse([{ kind: 'note', tooth: '16', box: 1, text: 'A', state: 'good', ...n }]).success;
    expect([ok({}), ok({ text: '' }), ok({ box: 2 }), ok({ tooth: '55' }), ok({ tooth: '55', box: 0 }), ok({ text: 'DEMASIADO' })]).toEqual([true, true, false, false, true, false]);
  });

  it('sectores: molares 4 al centro, premolares 2, anteriores 1, más las raíces', () => {
    expect(partsOf('16')).toEqual(['V', 'L', 'M', 'D', 'OMV', 'ODV', 'OML', 'ODL', 'R1', 'R2', 'R3']);
    expect(partsOf('24')).toEqual(['V', 'L', 'M', 'D', 'OV', 'OL', 'R1', 'R2']);
    expect(partsOf('11')).toEqual(['V', 'L', 'M', 'D', 'O', 'R1']);
    expect([partLabel('OML', '16'), partLabel('ODL', '46'), partLabel('OV', '24'), partLabel('R1', '11')]).toEqual(['Oclusal mesiopalatina', 'Oclusal distolingual', 'Oclusal vestibular', 'Raíz']);
  });

  it('pintar cambia de color, borra y se valida', () => {
    let list = setPaint(setPaint([], { tooth: '16', part: 'V', state: 'bad' }), { tooth: '16', part: 'R1', state: 'bad' });
    list = setPaint(list, { tooth: '16', part: 'V', state: 'good' });
    expect([paintOf(list, '16', 'V'), paintOf(list, '16', 'R1'), paintOf(list, '17', 'V')]).toEqual(['good', 'bad', null]);
    expect(list.every((x) => findingError(x) === null)).toBe(true);
    expect(findingError({ id: 'x', code: 'paint', tooth: '11', parts: ['OMV'], state: 'bad' })).toMatch(/sector/);
    expect(['V', 'R1'].reduce((l, part) => setPaint(l, { tooth: '16', part, state: null }), list)).toEqual([]);
    const marks = ([{ kind: 'paint', tooth: '16', part: 'V', state: 'bad' }, { kind: 'paint', tooth: '16', part: 'V', state: null }] as Mark[]).reduce(pushMark, [] as Mark[]);
    expect(marks).toHaveLength(1);
    expect(marksSchema.safeParse(marks).success).toBe(true);
    expect(marksSchema.safeParse([{ kind: 'paint', tooth: '11', part: 'R3', state: 'bad' }]).success).toBe(false);
    expect(marks.reduce(applyMark, [] as Finding[])).toEqual([]);
  });

  it('color fijo de las siglas', () => {
    expect([stateForSigla('CD'), stateForSigla('DEX'), stateForSigla('AM'), stateForSigla('D'), stateForSigla('ZZ')]).toEqual(['bad', 'good', null, null, null]);
  });
});
