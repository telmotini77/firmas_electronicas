/**
 * ActorRole — Actores que participan en el flujo de trámites del GAD.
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
export const ACTOR_METADATA: Record<
  ActorRole,
  {
    label: string;
    description: string;
    requiredTitle: string | null;
    color: string;
    signsAt: string[];
  }
> = {
  [ActorRole.CITIZEN]: {
    label: 'Ciudadano / Solicitante',
    description:
      'Presenta la solicitud con planos firmados digitalmente por un profesional habilitado',
    requiredTitle: null,
    color: '#6366f1',
    signsAt: [
      'Solicitud de permiso de construcción',
      'Declaración jurada de veracidad',
      'Autorización de inspección del predio',
    ],
  },
  [ActorRole.SECRETARY]: {
    label: 'Secretaría',
    description:
      'Recibe documentación, verifica completitud y gestiona notificaciones',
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
    description:
      'Revisa planos arquitectónicos, realiza inspección de campo y emite informe técnico',
    requiredTitle: 'ARCHITECT',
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
    description:
      'Evalúa informe técnico y emite resolución de aprobación o rechazo',
    requiredTitle: 'ARCHITECT',
    color: '#f59e0b',
    signsAt: [
      'Resolución de aprobación/rechazo',
      'Permiso de construcción definitivo',
    ],
  },
};
