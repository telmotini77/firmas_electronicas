/**
 * ProfessionalTitle — Títulos profesionales habilitantes para trámites
 * de ordenamiento territorial en Ecuador.
 *
 * En el contexto del GAD Municipal de Cañar, ciertos trámites (como permisos
 * de construcción) requieren que el documento sea avalado por un profesional
 * con un título específico registrado en SENECYT.
 *
 * Este enum se usa en dos momentos:
 * 1. Al crear el trámite: se indica qué título se requiere.
 * 2. Al validar con SENECYT: se compara el título registrado del firmante
 *    contra el título requerido por el tipo de trámite.
 *
 * Se puede extender fácilmente al agregar nuevas competencias.
 */
export enum ProfessionalTitle {
  ARCHITECT = 'ARCHITECT',
  CIVIL_ENGINEER = 'CIVIL_ENGINEER',
  ELECTRICAL_ENGINEER = 'ELECTRICAL_ENGINEER',
  ENVIRONMENTAL_ENGINEER = 'ENVIRONMENTAL_ENGINEER',
  TOPOGRAPHER = 'TOPOGRAPHER',
  URBAN_PLANNER = 'URBAN_PLANNER',
}
