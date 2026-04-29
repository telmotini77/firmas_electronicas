/**
 * WorkflowStage — Etapas del flujo de un permiso de construcción.
 *
 * Mapeado del diagrama de swim lanes del GAD Municipal.
 * Cada etapa tiene un actor responsable y requiere firma digital
 * para avanzar a la siguiente.
 *
 * FLUJO COMPLETO:
 *
 *  ┌─ CIUDADANO ─────────────────────────────────────────────────┐
 *  │ 1. SUBMISSION → Ciudadano sube documentos firmados          │
 *  └──────────────────────────────┬──────────────────────────────┘
 *                                 ▼
 *  ┌─ SECRETARÍA ─────────────────────────────────────────────────┐
 *  │ 2. RECEPTION → Secretaría recibe y firma acta de recepción  │
 *  │ 3. DOC_VERIFICATION → ¿Documentación completa?              │
 *  │    ├─ NO → RETURNED_INCOMPLETE (vuelve al ciudadano)        │
 *  │    └─ SÍ → continúa                                         │
 *  └──────────────────────────────┬──────────────────────────────┘
 *                                 ▼
 *  ┌─ TÉCNICO ────────────────────────────────────────────────────┐
 *  │ 4. PLAN_REVIEW → Revisa planos arquitectónicos/estructurales│
 *  │ 5. FIELD_INSPECTION → Inspección física del predio           │
 *  │ 6. TECHNICAL_REPORT → Genera y firma informe técnico        │
 *  │    ├─ DESFAVORABLE → TECHNICALLY_REJECTED                   │
 *  │    └─ FAVORABLE → continúa con recomendación                │
 *  └──────────────────────────────┬──────────────────────────────┘
 *                                 ▼
 *  ┌─ DIRECTOR ───────────────────────────────────────────────────┐
 *  │ 7. DIRECTOR_REVIEW → Evalúa informe técnico                 │
 *  │ 8. RESOLUTION → ¿Aprueba?                                   │
 *  │    ├─ NO → REJECTED (rechazado definitivamente)              │
 *  │    └─ SÍ → APPROVED                                         │
 *  └──────────────────────────────┬──────────────────────────────┘
 *                                 ▼
 *  ┌─ SECRETARÍA ─────────────────────────────────────────────────┐
 *  │ 9. PERMIT_ISSUED → Emite permiso de construcción firmado    │
 *  │10. NOTIFICATION → Notifica al ciudadano (firmado)            │
 *  └──────────────────────────────┬──────────────────────────────┘
 *                                 ▼
 *  ┌─ BLOCKCHAIN ─────────────────────────────────────────────────┐
 *  │11. BLOCKCHAIN_REGISTERED → Hash de todo el expediente        │
 *  │    registrado en Smart Contract                              │
 *  └──────────────────────────────────────────────────────────────┘
 */
export enum WorkflowStage {
  // ── CIUDADANO ──
  /** Ciudadano presenta solicitud con documentos firmados. */
  SUBMISSION = 'SUBMISSION',

  // ── SECRETARÍA (Recepción) ──
  /** Secretaría recibe y firma acta de recepción. */
  RECEPTION = 'RECEPTION',
  /** Secretaría verifica que la documentación esté completa. */
  DOC_VERIFICATION = 'DOC_VERIFICATION',
  /** Documentación devuelta al ciudadano por estar incompleta. */
  RETURNED_INCOMPLETE = 'RETURNED_INCOMPLETE',

  // ── TÉCNICO ──
  /** Técnico revisa planos arquitectónicos y estructurales. */
  PLAN_REVIEW = 'PLAN_REVIEW',
  /** Técnico realiza inspección física del predio. */
  FIELD_INSPECTION = 'FIELD_INSPECTION',
  /** Técnico genera y firma informe técnico de viabilidad. */
  TECHNICAL_REPORT = 'TECHNICAL_REPORT',
  /** Informe técnico desfavorable. */
  TECHNICALLY_REJECTED = 'TECHNICALLY_REJECTED',

  // ── DIRECTOR ──
  /** Director revisa el informe técnico y la recomendación. */
  DIRECTOR_REVIEW = 'DIRECTOR_REVIEW',
  /** Director firma resolución de aprobación o rechazo. */
  RESOLUTION = 'RESOLUTION',
  /** Trámite rechazado por el Director. */
  REJECTED = 'REJECTED',
  /** Trámite aprobado por el Director. */
  APPROVED = 'APPROVED',

  // ── SECRETARÍA (Emisión) ──
  /** Secretaría emite el permiso de construcción firmado. */
  PERMIT_ISSUED = 'PERMIT_ISSUED',
  /** Secretaría notifica al ciudadano el resultado. */
  NOTIFICATION = 'NOTIFICATION',

  // ── BLOCKCHAIN ──
  /** Hash del expediente completo registrado en blockchain. */
  BLOCKCHAIN_REGISTERED = 'BLOCKCHAIN_REGISTERED',
}

/**
 * Metadatos de cada etapa del workflow para validación y renderizado.
 */
export const STAGE_METADATA: Record<WorkflowStage, {
  label: string;
  actor: string;
  requiresSignature: boolean;
  isDecision: boolean;
  isTerminal: boolean;
}> = {
  [WorkflowStage.SUBMISSION]: {
    label: 'Presentación de Solicitud',
    actor: 'CITIZEN',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.RECEPTION]: {
    label: 'Recepción de Documentos',
    actor: 'SECRETARY',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.DOC_VERIFICATION]: {
    label: '¿Documentación Completa?',
    actor: 'SECRETARY',
    requiresSignature: false,
    isDecision: true,
    isTerminal: false,
  },
  [WorkflowStage.RETURNED_INCOMPLETE]: {
    label: 'Devuelto — Documentación Incompleta',
    actor: 'SECRETARY',
    requiresSignature: true,
    isDecision: false,
    isTerminal: true,
  },
  [WorkflowStage.PLAN_REVIEW]: {
    label: 'Revisión de Planos',
    actor: 'TECHNICIAN',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.FIELD_INSPECTION]: {
    label: 'Inspección de Campo',
    actor: 'TECHNICIAN',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.TECHNICAL_REPORT]: {
    label: 'Informe Técnico',
    actor: 'TECHNICIAN',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.TECHNICALLY_REJECTED]: {
    label: 'Rechazado Técnicamente',
    actor: 'TECHNICIAN',
    requiresSignature: true,
    isDecision: false,
    isTerminal: true,
  },
  [WorkflowStage.DIRECTOR_REVIEW]: {
    label: 'Revisión del Director',
    actor: 'PLANNING_DIRECTOR',
    requiresSignature: false,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.RESOLUTION]: {
    label: '¿Aprueba el Director?',
    actor: 'PLANNING_DIRECTOR',
    requiresSignature: true,
    isDecision: true,
    isTerminal: false,
  },
  [WorkflowStage.REJECTED]: {
    label: 'Trámite Rechazado',
    actor: 'PLANNING_DIRECTOR',
    requiresSignature: true,
    isDecision: false,
    isTerminal: true,
  },
  [WorkflowStage.APPROVED]: {
    label: 'Trámite Aprobado',
    actor: 'PLANNING_DIRECTOR',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.PERMIT_ISSUED]: {
    label: 'Emisión de Permiso',
    actor: 'SECRETARY',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.NOTIFICATION]: {
    label: 'Notificación al Ciudadano',
    actor: 'SECRETARY',
    requiresSignature: true,
    isDecision: false,
    isTerminal: false,
  },
  [WorkflowStage.BLOCKCHAIN_REGISTERED]: {
    label: 'Registrado en Blockchain',
    actor: 'SYSTEM',
    requiresSignature: false,
    isDecision: false,
    isTerminal: true,
  },
};
