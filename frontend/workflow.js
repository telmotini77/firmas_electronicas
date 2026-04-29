/**
 * Workflow Simulation — Simula el flujo completo de permisos de construcción
 * con 4 actores, cada uno firmando digitalmente en cada etapa.
 *
 * 4 escenarios disponibles:
 *   1. Aprobación completa (flujo feliz)
 *   2. Documentación incompleta (falla en Secretaría)
 *   3. Rechazo técnico (falla en Inspector)
 *   4. Rechazo del Director (falla en Director)
 */

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const btnSim = $('#btnSimulate');
const btnReset = $('#btnReset');
const scenarioSel = $('#scenario');
const timerEl = $('#timer');
const sigCountEl = $('#sigCount');

let timerInterval = null;
let sigCount = 0;

// ═════════════════════════════════════════════════════
// SCENARIO DEFINITIONS
// ═════════════════════════════════════════════════════

const SCENARIOS = {
  approved: {
    name: 'Aprobación Completa',
    steps: [
      { node: 'n-submission', lane: 0, connector: 'c-1', delay: 600, sig: true,
        detail: 'Ciudadano: Juan Pérez Mora\nCédula: 0301****78\nArchivo: plano_arquitectonico_v2.pdf\nFirma: ✓ PKCS#7 válida\nCA: Security Data S.A.\nCertificado: Vigente hasta 2027-06-15' },
      { node: 'n-reception', lane: 1, connector: null, delay: 500, sig: true,
        detail: 'Secretaria: María López\nCédula: 0302****12\nAcción: Acta de Recepción N° 2026-0456\nFirma: ✓ Certificado institucional GAD\nDocumentos recibidos: 5/5' },
      { node: 'n-doc-check', lane: 1, connector: 'c-2', delay: 400, sig: false,
        detail: 'Verificación de requisitos:\n✓ Solicitud formal firmada\n✓ Planos arquitectónicos (3 láminas)\n✓ Planos estructurales (2 láminas)\n✓ Escritura del predio\n✓ Pago de tasas municipales\n\nResultado: DOCUMENTACIÓN COMPLETA' },
      { node: 'n-plan-review', lane: 2, connector: null, delay: 700, sig: true,
        detail: 'Técnico: Arq. Carlos García López\nCédula: 0102****05\nSENECYT: REG-2020-001234 (Arquitecto)\nRevisión:\n✓ Retiros frontales cumple (5m)\n✓ COS PB: 70% ≤ 80% máx.\n✓ COS Total: 180% ≤ 200% máx.\n✓ Altura: 9m ≤ 12m máx.\nFirma: ✓ Informe de revisión firmado' },
      { node: 'n-inspection', lane: 2, connector: null, delay: 800, sig: true,
        detail: 'Inspección de campo:\nFecha: 2026-04-28\nDirección: Av. 24 de Mayo y Colón, Cañar\nLote: 450 m² (coincide con escritura)\nTopografía: Plana, sin riesgo\nServicios: Agua ✓ Luz ✓ Alcantarillado ✓\nColindantes: Sin conflictos\nFirma: ✓ Acta de inspección firmada in-situ' },
      { node: 'n-tech-report', lane: 2, connector: null, delay: 600, sig: true,
        detail: 'Informe Técnico N° IT-2026-0891\nProyecto: Vivienda unifamiliar 2 plantas\nÁrea construida: 180 m²\nSistema constructivo: Hormigón armado\nNorma sísmica: NEC-SE-DS ✓\nResultado: VIABLE\nFirma: ✓ Dictamen técnico firmado' },
      { node: 'n-tech-decision', lane: 2, connector: 'c-3', delay: 300, sig: false,
        detail: 'Evaluación técnica:\n✓ Planos cumplen normativa municipal\n✓ Predio apto para construcción\n✓ No existe riesgo natural\n✓ Servicios básicos disponibles\n\nRECOMENDACIÓN: FAVORABLE' },
      { node: 'n-dir-review', lane: 3, connector: null, delay: 500, sig: false,
        detail: 'Director: Arq. Roberto Andrade\nRevisión del expediente:\n✓ Informe técnico favorable\n✓ Documentación completa\n✓ Pagos al día\n✓ Sin observaciones pendientes' },
      { node: 'n-dir-decision', lane: 3, connector: 'c-4', delay: 600, sig: true,
        detail: 'RESOLUCIÓN N° RP-2026-0234\nEl Director de Planificación del GAD\nMunicipal del Cantón Cañar\n\nRESUELVE: APROBAR el permiso de\nconstrucción solicitado.\n\nFirma: ✓ Resolución firmada digitalmente\nCA: Banco Central del Ecuador' },
      { node: 'n-permit', lane: 4, connector: null, delay: 500, sig: true,
        detail: 'PERMISO DE CONSTRUCCIÓN\nN° PC-2026-0189\nPropietario: Juan Pérez Mora\nUbicación: Av. 24 de Mayo y Colón\nÁrea: 180 m² en 2 plantas\nVigencia: 24 meses\nFirma: ✓ Permiso emitido con firma digital' },
      { node: 'n-notify', lane: 4, connector: 'c-5', delay: 400, sig: true,
        detail: 'Notificación al ciudadano:\nDestinatario: Juan Pérez Mora\nAsunto: Permiso de Construcción APROBADO\nAdjunto: PC-2026-0189.pdf (firmado)\nCanal: Correo electrónico certificado\nFirma: ✓ Notificación firmada' },
      { node: 'n-blockchain', lane: 5, connector: null, delay: 1500, sig: false,
        detail: '⛓ REGISTRO BLOCKCHAIN\nHash del expediente: SHA-256\n= a4f8c2d1e6b9...7f3a (64 chars)\n\n10 firmas digitales verificadas\nSmart Contract: 0x742d...2bD18\ntxHash: 0x8f2a...c4d1\nBloque: #18,234,567\n\n⛔ LOPDP: Solo hashes en blockchain\n   Datos personales en BD del GAD' },
    ],
  },
  incomplete: {
    name: 'Documentación Incompleta',
    steps: [
      { node: 'n-submission', lane: 0, connector: 'c-1', delay: 600, sig: true,
        detail: 'Ciudadano: Ana Martínez\nCédula: 0305****90\nArchivos subidos: 3/5\nFirma: ✓ PKCS#7 válida' },
      { node: 'n-reception', lane: 1, connector: null, delay: 500, sig: true,
        detail: 'Secretaria: María López\nAcción: Acta de Recepción (parcial)\nFirma: ✓ Acta firmada' },
      { node: 'n-doc-check', lane: 1, connector: null, delay: 400, sig: false,
        detail: 'Verificación de requisitos:\n✓ Solicitud formal firmada\n✓ Planos arquitectónicos\n✗ Planos estructurales — FALTANTE\n✗ Escritura del predio — FALTANTE\n✓ Pago de tasas\n\nResultado: DOCUMENTACIÓN INCOMPLETA',
        fail: true },
      { node: 'n-incomplete', lane: 1, connector: null, delay: 500, sig: true, show: true,
        detail: 'DEVOLUCIÓN AL CIUDADANO\nMotivo: Documentación incompleta\nFaltantes:\n  1. Planos estructurales\n  2. Escritura notarizada del predio\nPlazo: 15 días hábiles para completar\nFirma: ✓ Notificación de devolución firmada' },
    ],
  },
  'tech-rejected': {
    name: 'Rechazo Técnico',
    steps: [
      { node: 'n-submission', lane: 0, connector: 'c-1', delay: 500, sig: true, detail: 'Ciudadano sube documentos\nFirma: ✓ válida' },
      { node: 'n-reception', lane: 1, connector: null, delay: 400, sig: true, detail: 'Recepción OK\nFirma: ✓' },
      { node: 'n-doc-check', lane: 1, connector: 'c-2', delay: 300, sig: false, detail: 'Documentación: COMPLETA ✓' },
      { node: 'n-plan-review', lane: 2, connector: null, delay: 700, sig: true,
        detail: 'Técnico: Arq. Carlos García\nRevisión de planos:\n✗ COS PB: 95% > 80% máximo\n✗ Retiro frontal: 2m < 5m mínimo\n✗ Altura: 15m > 12m máximo\n\n3 INCUMPLIMIENTOS DETECTADOS' },
      { node: 'n-inspection', lane: 2, connector: null, delay: 600, sig: true, detail: 'Inspección: Predio en zona de riesgo\n✗ Suelo inestable detectado\nFirma: ✓ Acta firmada' },
      { node: 'n-tech-report', lane: 2, connector: null, delay: 500, sig: true, detail: 'Informe: NO VIABLE\n3 incumplimientos normativos\n+ riesgo geotécnico\nFirma: ✓ Dictamen firmado' },
      { node: 'n-tech-decision', lane: 2, connector: null, delay: 300, sig: false,
        detail: 'RECOMENDACIÓN: DESFAVORABLE\nNo cumple normativa NEC ni ordenanza municipal', fail: true },
      { node: 'n-tech-rejected', lane: 2, connector: null, delay: 500, sig: true, show: true,
        detail: 'RECHAZO TÉCNICO\nMotivo: Incumplimiento normativo\nEl ciudadano puede corregir y\npresentar nueva solicitud.\nFirma: ✓ Rechazo técnico firmado' },
    ],
  },
  'director-rejected': {
    name: 'Rechazo del Director',
    steps: [
      { node: 'n-submission', lane: 0, connector: 'c-1', delay: 400, sig: true, detail: 'Ciudadano presenta solicitud\nFirma: ✓' },
      { node: 'n-reception', lane: 1, connector: null, delay: 350, sig: true, detail: 'Recepción OK — Firma: ✓' },
      { node: 'n-doc-check', lane: 1, connector: 'c-2', delay: 250, sig: false, detail: 'Documentación: COMPLETA ✓' },
      { node: 'n-plan-review', lane: 2, connector: null, delay: 500, sig: true, detail: 'Planos OK con observaciones menores\nFirma: ✓' },
      { node: 'n-inspection', lane: 2, connector: null, delay: 500, sig: true, detail: 'Inspección: Predio apto\nFirma: ✓' },
      { node: 'n-tech-report', lane: 2, connector: null, delay: 400, sig: true, detail: 'Informe: VIABLE con condiciones\nFirma: ✓' },
      { node: 'n-tech-decision', lane: 2, connector: 'c-3', delay: 250, sig: false, detail: 'RECOMENDACIÓN: FAVORABLE\n(con condiciones)' },
      { node: 'n-dir-review', lane: 3, connector: null, delay: 500, sig: false,
        detail: 'Director detecta conflicto:\nEl predio está en zona protegida\npor ordenanza municipal 2025-12\nque no fue considerada en informe' },
      { node: 'n-dir-decision', lane: 3, connector: null, delay: 500, sig: true,
        detail: 'RESOLUCIÓN: RECHAZADO\nMotivo: Predio en zona de protección\nOrdenanza: 2025-12 Art. 15\nFirma: ✓ Resolución de rechazo firmada', fail: true },
      { node: 'n-dir-rejected', lane: 3, connector: null, delay: 400, sig: true, show: true,
        detail: 'TRÁMITE RECHAZADO DEFINITIVAMENTE\nEl ciudadano puede apelar ante\nel Concejo Municipal en 10 días hábiles\nFirma: ✓ Notificación de rechazo firmada' },
    ],
  },
};

// ═════════════════════════════════════════════════════
// SIMULATION ENGINE
// ═════════════════════════════════════════════════════

btnSim.addEventListener('click', runSimulation);
btnReset.addEventListener('click', resetAll);

async function runSimulation() {
  const scenario = SCENARIOS[scenarioSel.value];
  if (!scenario) return;

  // Lock UI
  btnSim.disabled = true;
  btnReset.classList.add('hidden');
  sigCount = 0;
  sigCountEl.textContent = '0';

  // Reset all nodes
  resetNodes();

  // Start timer
  const t0 = Date.now();
  timerEl.classList.remove('hidden');
  timerInterval = setInterval(() => {
    timerEl.textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's';
  }, 100);

  // Run each step
  const lanes = $$('.lane');
  const connectors = ['c-1', 'c-2', 'c-3', 'c-4', 'c-5'];

  for (const step of scenario.steps) {
    const node = $(`#${step.node}`);
    const lane = lanes[step.lane];
    if (!node || !lane) continue;

    // Show terminal nodes that were hidden
    if (step.show) {
      node.classList.remove('hidden');
    }

    // Activate lane
    lane.classList.add('lane--active');
    lane.classList.remove('lane--done', 'lane--error');

    // Activate node
    node.classList.add('node--active');
    node.classList.remove('node--done', 'node--failed');

    // Wait
    await sleep(step.delay);

    // Show detail
    if (step.detail) {
      const det = node.querySelector('.node__detail');
      if (det) {
        det.textContent = step.detail;
        det.classList.remove('hidden');
      }
    }

    // Count signature
    if (step.sig) {
      sigCount++;
      sigCountEl.textContent = sigCount;
    }

    // Resolve node
    if (step.fail) {
      node.classList.remove('node--active');
      node.classList.add('node--failed');
      lane.classList.remove('lane--active');
      lane.classList.add('lane--error');
      // Don't activate connector on failure
      break; // Stop the pipeline
    } else {
      node.classList.remove('node--active');
      node.classList.add('node--done');
    }

    // Show terminal error nodes (they come after the fail, but we continue to show them)
    if (step.show && !step.fail) {
      node.classList.add('node--done');
      // Mark lane as done if this is the last show-node
    }

    // Activate connector
    if (step.connector) {
      const conn = $(`#${step.connector}`);
      if (conn) {
        conn.classList.add('lane-connector--done');
        conn.style.opacity = '1';
      }
      // Mark lane as done
      lane.classList.remove('lane--active');
      lane.classList.add('lane--done');
    }
  }

  // If last step wasn't a fail, mark last lane as done
  const lastStep = scenario.steps[scenario.steps.length - 1];
  if (!lastStep.fail) {
    const lastLane = $$('.lane')[lastStep.lane];
    if (lastLane) {
      lastLane.classList.remove('lane--active');
      lastLane.classList.add('lane--done');
    }
  }

  // Stop timer
  clearInterval(timerInterval);
  timerInterval = null;

  // Show reset
  btnSim.disabled = false;
  btnReset.classList.remove('hidden');
}

function resetNodes() {
  $$('.node').forEach((n) => {
    n.classList.remove('node--active', 'node--done', 'node--failed');
    const d = n.querySelector('.node__detail');
    if (d) { d.classList.add('hidden'); d.textContent = ''; }
  });
  // Hide terminal nodes
  $$('.node--terminal').forEach((n) => n.classList.add('hidden'));
  // Reset lanes
  $$('.lane').forEach((l) => l.classList.remove('lane--active', 'lane--done', 'lane--error'));
  // Reset connectors
  $$('.lane-connector').forEach((c) => {
    c.classList.remove('lane-connector--active', 'lane-connector--done');
    c.style.opacity = '';
  });
}

function resetAll() {
  resetNodes();
  timerEl.classList.add('hidden');
  timerEl.textContent = '0.0s';
  btnReset.classList.add('hidden');
  sigCount = 0;
  sigCountEl.textContent = '0';
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
