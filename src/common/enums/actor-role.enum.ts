/**
 * ActorRole — Roles/Actores del flujo de permisos de construcción.
 *
 * Basado en el diagrama de swim lanes del proceso del GAD Municipal.
 * Cada actor participa en etapas específicas del trámite y TODOS
 * certifican con firma digital electrónica (.p12).
 *
 * ┌────────────────────────────────────────────────────────────────┐
 * │  CARRIL 1: CIUDADANO/SOLICITANTE                              │
 * │  → Inicia el trámite, sube documentos firmados digitalmente  │
 * ├────────────────────────────────────────────────────────────────┤
 * │  CARRIL 2: SECRETARÍA                                         │
 * │  → Recepción, verificación documental, notificaciones        │
 * ├────────────────────────────────────────────────────────────────┤
 * │  CARRIL 3: TÉCNICO/INSPECTOR                                  │
 * │  → Revisión técnica, inspección de campo, informe técnico    │
 * ├────────────────────────────────────────────────────────────────┤
 * │  CARRIL 4: DIRECTOR DE PLANIFICACIÓN                          │
 * │  → Aprobación/rechazo final, firma de resolución             │
 * └────────────────────────────────────────────────────────────────┘
 *
 * Todos los actores firman digitalmente en sus respectivas etapas.
 * El sistema valida cada firma con PKI antes de permitir la
 * transición al siguiente paso del workflow.
 */
export enum ActorRole {
  /** Ciudadano que solicita el permiso de construcción. */
  CITIZEN = 'CITIZEN',

  /** Secretaría de recepción documental del GAD. */
  SECRETARY = 'SECRETARY',

  /** Técnico/Inspector que revisa planos e inspecciona el predio. */
  TECHNICIAN = 'TECHNICIAN',

  /** Director de Planificación que aprueba o rechaza el trámite. */
  PLANNING_DIRECTOR = 'PLANNING_DIRECTOR',
}

/**
 * Metadatos de cada actor para renderizado en frontend
 * y validación de competencia.
 */
export const ACTOR_METADATA: Record<ActorRole, {
  label: string;
  description: string;
  requiredTitle: string | null;
  color: string;
  signsAt: string[];
}> = {
  [ActorRole.CITIZEN]: {
    label: 'Ciudadano / Solicitante',
    description: 'Presenta la solicitud con planos firmados digitalmente por un profesional habilitado',
    requiredTitle: null, // No requiere título profesional
    color: '#6366f1',
    signsAt: [
      'Solicitud de permiso de construcción',
      'Declaración jurada de veracidad',
      'Autorización de inspección del predio',
    ],
  },
  [ActorRole.SECRETARY]: {
    label: 'Secretaría',
    description: 'Recibe documentación, verifica completitud y gestiona notificaciones',
    requiredTitle: null,
    color: '#8b5cf6',
    signsAt: [
      'Acta de recepción de documentos',
      'Certificado de completitud documental',
      'Notificación de resolución al ciudadano',
    ],
  },
  [ActorRole.TECHNICIAN]: {
    label: 'Técnico / Inspector',
    description: 'Revisa planos arquitectónicos, realiza inspección de campo y emite informe técnico',
    requiredTitle: 'ARCHITECT', // Requiere ser Arquitecto o Ing. Civil
    color: '#10b981',
    signsAt: [
      'Informe de revisión de planos',
      'Acta de inspección de campo',
      'Informe técnico de viabilidad',
      'Recomendación técnica (favorable/desfavorable)',
    ],
  },
  [ActorRole.PLANNING_DIRECTOR]: {
    label: 'Director de Planificación',
    description: 'Evalúa informe técnico y emite resolución de aprobación o rechazo',
    requiredTitle: 'ARCHITECT', // Director debe ser profesional habilitado
    color: '#f59e0b',
    signsAt: [
      'Resolución de aprobación/rechazo',
      'Permiso de construcción definitivo',
    ],
  },
};
