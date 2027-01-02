/**
 * Datos de ejemplo para /dev/* (solo desarrollo). Copian los del diseño
 * para comparar pantalla a pantalla sin conectar Supabase.
 */
import type { AgendaItem, ClinicSession, FileWithUrl, Patient, PatientCard, PatientCondition, Service, VisitWithTreatments, Odontogram, Payment, TreatmentWithService } from '@/types/domain';
import { linkVisits } from '@/lib/visits';
import type { Finding } from '@/lib/odontogram';

const now = '2026-10-05T14:00:00Z';
const clinic = '00000000-0000-0000-0000-00000000c111';
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

export const fxPatientCards: PatientCard[] = [
  { id: uid(1), record_number: 'HC-00248', legacy_record_number: null, first_names: 'Rosa Elvira', last_names: 'Quispe Mamani', dni: '41827365', phone: '951284736', age: 47, alerts: ['Alergia: penicilina', 'Diabetes', 'Presión alta'], last_visit: '2026-09-28' },
  { id: uid(2), record_number: 'HC-00251', legacy_record_number: null, first_names: 'Luis Alberto', last_names: 'Huamán Ccama', dni: '72451983', phone: '987105342', age: 34, alerts: [], last_visit: '2026-10-02' },
  { id: uid(3), record_number: 'HC-00250', legacy_record_number: null, first_names: 'María Fernanda', last_names: 'Torres Salazar', dni: '70318426', phone: '964773019', age: 29, alerts: ['Embarazada'], last_visit: '2026-10-01' },
  { id: uid(4), record_number: 'HC-00197', legacy_record_number: null, first_names: 'Jorge Luis', last_names: 'Mendoza Apaza', dni: '29561840', phone: '958402117', age: 61, alerts: ['Enfermedad cardiaca', 'Recibe medicamento'], last_visit: '2026-09-30' },
  { id: uid(5), record_number: 'HC-00243', legacy_record_number: '0187', first_names: 'Carmen Rosa', last_names: 'Condori Flores', dni: '40976215', phone: '973618254', age: 52, alerts: [], last_visit: '2026-09-26' },
  { id: uid(6), record_number: 'HC-00249', legacy_record_number: null, first_names: 'Diego Armando', last_names: 'Paredes Vilca', dni: '76840193', phone: null, age: 17, alerts: [], last_visit: '2026-09-25' },
];

export const fxSearchResults: PatientCard[] = [fxPatientCards[0]!, { ...fxPatientCards[0]!, id: uid(7), record_number: 'HC-00236', first_names: 'Ana Sofía', last_names: 'Quispe Ramos', dni: '73905418', phone: '986214590', age: 24, alerts: [], last_visit: '2026-07-04' }];

export const fxPatient: Patient = {
  id: uid(1),
  clinic_id: clinic,
  record_number: 'HC-00248',
  legacy_record_number: '0152',
  first_names: 'Rosa Elvira',
  last_names: 'Quispe Mamani',
  dni: '41827365',
  birth_date: '1979-03-14',
  sex: 'F',
  phone: '951284736',
  email: 'rosa.quispe79@gmail.com',
  address: 'Calle Mercaderes 418, Cercado, Arequipa',
  occupation: 'Comerciante',
  marital_status: 'casado',
  notes: null,
  deleted_at: null,
  created_by: null,
  created_at: '2025-03-03T15:00:00Z',
  updated_at: now,
};

export const fxAlerts = ['Alergia: penicilina', 'Diabetes', 'Presión alta / baja', 'Recibe medicamento'];

const cond = (code: string, label: string, active: boolean, detail: string | null, i: number): PatientCondition => ({
  conditionId: uid(100 + i),
  code,
  label,
  active,
  detail,
  updatedAt: active ? '2026-09-28T15:00:00Z' : null,
});

export const fxConditions: PatientCondition[] = [
  cond('allergy', 'Alergias', true, 'Penicilina: urticaria generalizada', 1),
  cond('diabetes', 'Diabetes', true, 'Tipo 2 · metformina 850 mg', 2),
  cond('bleeding', 'Hemorragias', false, null, 3),
  cond('blood_pressure', 'Presión alta / baja', true, 'Presión alta, controlada', 4),
  cond('gastric_ulcer', 'Úlcera gástrica', false, null, 5),
  cond('heart_disease', 'Enfermedad cardiaca', false, null, 6),
  cond('medication', 'Recibe medicamento', true, 'Metformina 850 mg, losartán 50 mg', 7),
  cond('other_disease', 'Otra enfermedad', false, null, 8),
  cond('pregnant', 'Embarazada', false, null, 9),
];

const PRICES: Record<string, number> = {
  'Resina simple': 80, 'Resina compuesta': 120, 'Resina compleja': 150, 'Endodoncia unirradicular': 350, 'Endodoncia multirradicular': 550,
  'Biopulpotomía': 180, Perno: 200, 'Prótesis fija': 900, Profilaxis: 80, Destartraje: 100, 'Blanqueamiento dental': 450, Exodoncia: 120,
  'Rayos X': 30, 'Consulta / evaluación': 50,
};
const svc = (n: number, name: string) => ({ id: uid(200 + n), name });
const tr = (n: number, visit: number, service: { id: string; name: string }, tooth: string | null, status: 'planned' | 'in_progress' | 'done') => ({
  id: uid(300 + n),
  clinic_id: clinic,
  patient_id: uid(1),
  visit_id: uid(400 + visit),
  service_id: service.id,
  service,
  tooth,
  status,
  notes: null,
  price: PRICES[service.name] ?? null,
  billable: visit !== 3,
  deleted_at: null,
  created_by: null,
  created_at: `2026-09-0${n}T10:00:00Z`,
  updated_at: now,
});
const visit = (n: number, date: string, reason: string, notes: string, treatments: Omit<TreatmentWithService, 'payments' | 'sessions'>[]): VisitWithTreatments => ({
  id: uid(400 + n),
  clinic_id: clinic,
  patient_id: uid(1),
  appointment_id: null,
  visit_date: date,
  reason,
  notes,
  deleted_at: null,
  created_by: null,
  doctor_id: uid(n === 2 ? 901 : 900),
  created_at: `${date}T15:00:00Z`,
  updated_at: now,
  treatments: treatments as TreatmentWithService[],
  continued: [],
});

const pay = (n: number, treatment: number, visit: number | null, amount: number, paid_on: string, voided = false): Payment => ({
  id: uid(970 + n), clinic_id: clinic, patient_id: uid(1), treatment_id: uid(300 + treatment), visit_id: visit ? uid(400 + visit) : null, amount, method: n === 2 ? 'wallet' : 'cash', paid_on,
  voided_at: voided ? now : null, voided_by: voided ? uid(900) : null, created_by: null, created_at: `${paid_on}T15:00:00Z`,
});

/** Endodoncia de S/ 500 en curso: sesión 1 (pagó 100) y sesión 2 (pagó 200). */
export const fxVisits: VisitWithTreatments[] = linkVisits([
  visit(4, '2026-10-02', 'Continúa endodoncia', '', []),
  visit(1, '2026-09-28', 'Dolor en molar inferior derecho', 'Apertura cameral y conductometría. Medicación intraconducto con hidróxido de calcio. Refiere dolor a la percusión.', [
    tr(1, 1, svc(5, 'Endodoncia multirradicular'), '46', 'in_progress'),
    tr(2, 1, svc(18, 'Rayos X'), '46', 'done'),
  ]),
  visit(2, '2026-09-14', 'Control y limpieza', 'Sangrado leve al sondaje en sector anteroinferior. Se refuerza técnica de cepillado.', [
    tr(3, 2, svc(11, 'Profilaxis'), null, 'done'),
    tr(4, 2, svc(12, 'Destartraje'), null, 'done'),
  ]),
  visit(3, '2026-07-22', 'Caries en premolares', 'Pieza 15 queda pendiente por tiempo. Sensibilidad al frío.', [
    tr(5, 3, svc(1, 'Resina simple'), '24', 'done'),
    tr(6, 3, svc(2, 'Resina compuesta'), '15', 'planned'),
  ]),
], [
  pay(1, 1, 1, 100, '2026-09-28'), pay(2, 1, 4, 200, '2026-10-02'), pay(3, 1, null, 50, '2026-10-02', true),
  pay(4, 2, 1, 30, '2026-09-28'), pay(5, 3, 2, 80, '2026-09-14'),
], [
  { treatment_id: uid(301), visit_id: uid(401), notes: null }, { treatment_id: uid(301), visit_id: uid(404), notes: 'Conductometría' },
  ...[[2, 1], [3, 2], [4, 2], [5, 3]].map(([t, v]) => ({ treatment_id: uid(300 + t!), visit_id: uid(400 + v!), notes: null })),
]);

const file = (n: number, kind: FileWithUrl['kind'], caption: string | null, created: string, page: number | null = null): FileWithUrl => ({
  id: uid(500 + n),
  clinic_id: clinic,
  patient_id: uid(1),
  visit_id: null,
  kind,
  storage_path: `${clinic}/${uid(1)}/${uid(500 + n)}.webp`,
  mime_type: 'image/webp',
  size_bytes: 300000,
  page_number: page,
  caption,
  taken_at: null,
  deleted_at: null,
  created_by: null,
  created_at: created,
  url: null,
});

export const fxFiles: FileWithUrl[] = [
  file(1, 'xray', 'Pieza 46 · inicial', '2026-09-28T15:00:00Z'),
  file(2, 'xray', 'Pieza 46 · conductometría', '2026-09-28T15:10:00Z'),
  file(3, 'photo', 'Arcada inferior', '2026-09-14T15:00:00Z'),
  file(4, 'photo', 'Vista frontal', '2026-09-14T15:05:00Z'),
  file(5, 'paper_record', null, '2025-03-03T15:00:00Z', 1),
  file(6, 'paper_record', null, '2025-03-03T15:00:00Z', 2),
];

type Svc = Pick<Service, 'id' | 'name' | 'category' | 'requires_tooth' | 'sort_order'> & { price: number | null; hidden: boolean; own: boolean };
const s = (n: number, name: string, category: string, requires_tooth: boolean): Svc => ({
  id: uid(200 + n),
  name,
  category,
  requires_tooth,
  sort_order: n,
  price: PRICES[name] ?? null,
  hidden: false,
  own: false,
});

export const fxServices: Svc[] = [
  s(1, 'Resina simple', 'Restauraciones', true),
  s(2, 'Resina compuesta', 'Restauraciones', true),
  s(3, 'Resina compleja', 'Restauraciones', true),
  s(4, 'Endodoncia unirradicular', 'Endodoncia', true),
  s(5, 'Endodoncia multirradicular', 'Endodoncia', true),
  s(6, 'Biopulpotomía', 'Endodoncia', true),
  s(7, 'Perno', 'Prótesis', true),
  s(8, 'Prótesis fija', 'Prótesis', false),
  s(9, 'Prótesis parcial removible', 'Prótesis', false),
  s(10, 'Prótesis total', 'Prótesis', false),
  s(11, 'Profilaxis', 'Prevención y estética', false),
  s(12, 'Destartraje', 'Prevención y estética', false),
  s(13, 'Blanqueamiento dental', 'Prevención y estética', false),
  s(14, 'Cirugía bucal', 'Cirugía', false),
  s(15, 'Implantes', 'Cirugía', true),
  s(16, 'Ortodoncia inicial', 'Ortodoncia', false),
  s(17, 'Ortodoncia mensualidad', 'Ortodoncia', false),
  s(18, 'Rayos X', 'Diagnóstico y otros', false),
  s(19, 'Otros', 'Diagnóstico y otros', false),
];

export const fxSession: ClinicSession = {
  userId: uid(900),
  displayName: 'Dra. Lucía Mamani',
  role: 'owner',
  team: [
    { userId: uid(900), name: 'Dra. Lucía Mamani', role: 'owner', active: true },
    { userId: uid(901), name: 'Dr. Luis Ramos', role: 'dentist', active: true },
    { userId: uid(902), name: 'Fiorella Apaza', role: 'assistant', active: true },
  ],
  email: 'demo@fichadent.pe',
  clinic: {
    id: clinic,
    name: 'Consultorio Dental Sonrisa',
    phone: '987654321',
    address: 'Jr. Lima 123, Puno',
    logoPath: null,
    logoUrl: null,
    brandColor: '#0F766E',
    plan: 'trial',
    trialEndsAt: '2026-10-10T05:00:00Z',
    trialDaysLeft: 5,
  },
};

/** Agenda de ejemplo alrededor del 5 oct 2026 (lunes). */
const ap = (n: number, date: string, time: string, minutes: number, name: string, status: AgendaItem['status'], reason: string | null, patient = true): AgendaItem => {
  const starts = `${date}T${time}:00-05:00`;
  return {
    id: uid(700 + n),
    starts_at: starts,
    ends_at: new Date(new Date(starts).getTime() + minutes * 60000).toISOString(),
    status,
    reason,
    notes: n === 3 ? 'Trae radiografía de la pieza 36.' : null,
    patient_id: patient ? uid(n) : null,
    name,
    phone: '95128473' + (n % 10),
    record_number: patient ? `HC-00${240 + n}` : null,
    visit_id: status === 'done' ? uid(800 + n) : null,
  };
};

export const fxAgenda: AgendaItem[] = [
  ap(1, '2026-10-05', '09:00', 30, 'Rosa Elvira Quispe Mamani', 'done', 'Control'),
  ap(2, '2026-10-05', '10:00', 60, 'Julio César Mamani Ccama', 'confirmed', 'Endodoncia'),
  ap(3, '2026-10-05', '10:30', 30, 'Lucía Choque Flores', 'scheduled', 'Evaluación'),
  ap(4, '2026-10-05', '12:00', 45, 'Pedro Vilca Calsina', 'no_show', 'Limpieza'),
  ap(5, '2026-10-05', '16:00', 45, 'María Fernanda Torres Salazar', 'scheduled', 'Control'),
  ap(6, '2026-10-05', '18:00', 30, 'Roberto Ccori', 'scheduled', 'Primera consulta', false),
  ap(7, '2026-10-06', '09:30', 30, 'Ana Sofía Coaquira', 'confirmed', 'Ortodoncia'),
  ap(8, '2026-10-07', '15:00', 60, 'Diego Cutipa Zea', 'scheduled', 'Resina'),
  ap(9, '2026-10-08', '11:00', 30, 'Carmen Arapa', 'cancelled', 'Control'),
  ap(10, '2026-10-09', '17:00', 30, 'Gabriela Turpo', 'scheduled', 'Evaluación'),
  ap(11, '2026-10-10', '10:00', 90, 'Miguel Ángel Larico', 'confirmed', 'Endodoncia'),
  ap(12, '2026-10-14', '09:00', 30, 'José Luis Condori', 'scheduled', 'Control'),
  ap(13, '2026-10-21', '16:30', 30, 'Rosa Elvira Quispe Mamani', 'scheduled', 'Control'),
].map((a, i) => ({ ...a, doctor_id: uid(i % 3 === 1 ? 901 : 900) }));

/** Uno cerrado y uno abierto con todos los símbolos de la norma repartidos. */
const f = (n: number, code: Finding['code'], tooth: string, state: Finding['state'], extra: Partial<Finding> = {}): Finding => ({ id: `f${n}`, code, tooth, state, ...extra });
const fxInitial: Finding[] = [
  f(1, 'caries', '16', 'bad', { option: 'CD', surfaces: ['O', 'M'] }),
  f(2, 'restoration', '26', 'good', { option: 'R', surfaces: ['O'] }),
  f(3, 'absent', '46', 'good', { option: 'DEX' }),
];
export const fxOdontograms: Odontogram[] = [
  { id: uid(950), clinic_id: clinic, patient_id: uid(1), kind: 'initial', findings: fxInitial, specifications: null, observations: null, closed_at: '2025-03-03T16:00:00Z', closed_by: uid(900), created_by: uid(900), created_at: '2025-03-03T15:00:00Z', updated_at: '2025-03-03T16:00:00Z' },
  {
    id: uid(951), clinic_id: clinic, patient_id: uid(1), kind: 'evolution', specifications: 'Pieza 16: caries profunda, sensibilidad al frío.', observations: null,
    closed_at: null, closed_by: null, created_by: uid(900), created_at: '2026-12-20T15:00:00Z', updated_at: '2026-12-20T16:00:00Z',
    findings: [
      ...fxInitial,
      f(4, 'mobility', '16', 'bad', { option: 'M1' }), f(5, 'pulp', '15', 'good', { option: 'TC' }), f(6, 'crown', '15', 'good', { option: 'CMC' }),
      f(7, 'impacted', '18', 'good'), f(8, 'fracture', '11', 'bad', { option: 'ambas' }), f(9, 'diastema', '11', 'good', { to: '21' }),
      f(10, 'erupting', '28', 'good'), f(11, 'peg', '22', 'good'), f(12, 'gemination', '13', 'good'), f(13, 'extruded', '27', 'good'), f(14, 'intruded', '17', 'good'),
      f(15, 'rotated', '23', 'good', { option: 'mesial' }), f(16, 'post', '24', 'bad'), f(17, 'temp_restoration', '25', 'bad', { surfaces: ['O', 'D'] }),
      f(18, 'fixed_prosthesis', '45', 'good', { to: '47' }), f(19, 'removable_prosthesis', '34', 'bad', { to: '37' }), f(20, 'fixed_ortho', '43', 'good', { to: '33' }),
      f(21, 'sealant', '38', 'good'), f(22, 'temp_crown', '44', 'bad'), f(23, 'root', '48', 'bad'), f(24, 'implant', '36', 'good'),
      f(25, 'caries', '75', 'bad', { option: 'CE', surfaces: ['O'] }), f(26, 'absent', '51', 'good', { option: 'DAO' }), f(27, 'pulp', '85', 'good', { option: 'PP' }),
      f(28, 'fusion', '71', 'good', { to: '72' }), f(29, 'supernumerary', '12', 'good', { to: '11' }), f(30, 'removable_ortho', '55', 'good', { to: '65' }),
      f(31, 'worn', '31', 'bad', { surfaces: ['O'] }), f(32, 'transposition', '33', 'good', { to: '34' }), f(33, 'restoration', '16', 'bad', { option: 'AM', surfaces: ['D'] }),
    ],
  },
];
