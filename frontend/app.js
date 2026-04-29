/**
 * GAD Municipal de Cañar — Frontend de Demostración
 *
 * Este archivo simula las respuestas del backend NestJS para demostrar
 * visualmente el flujo completo de verificación documental.
 *
 * Cada paso del pipeline se ejecuta secuencialmente con delays realistas
 * que simulan la latencia real de cada servicio.
 */

// ════════════════════════════════════════════════════════════════
// DOM REFERENCES
// ════════════════════════════════════════════════════════════════
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const dropzone = $('#dropzone');
const fileInput = $('#fileInput');
const fileInfo = $('#fileInfo');
const fileName = $('#fileName');
const fileSize = $('#fileSize');
const removeFile = $('#removeFile');
const btnVerify = $('#btnVerify');
const btnReset = $('#btnReset');
const tosSelect = $('#tosVersion');
const tosTag = $('#tosTag');
const pipelineTimer = $('#pipelineTimer');
const resultsPanel = $('#resultsPanel');
const resultsGrid = $('#resultsGrid');

let selectedFile = null;
let timerInterval = null;

// ════════════════════════════════════════════════════════════════
// FILE UPLOAD HANDLING
// ════════════════════════════════════════════════════════════════

// Click to upload
dropzone.addEventListener('click', () => fileInput.click());

// Drag & Drop
dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('dropzone--active');
});

dropzone.addEventListener('dragleave', () => {
  dropzone.classList.remove('dropzone--active');
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dropzone--active');
  const files = e.dataTransfer.files;
  if (files.length > 0) handleFile(files[0]);
});

// File input change
fileInput.addEventListener('change', () => {
  if (fileInput.files.length > 0) handleFile(fileInput.files[0]);
});

// Remove file
removeFile.addEventListener('click', () => {
  selectedFile = null;
  fileInfo.classList.add('hidden');
  dropzone.classList.remove('hidden');
  btnVerify.disabled = true;
  fileInput.value = '';
});

function handleFile(file) {
  // Validate PDF
  if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
    showStepError('step-governance', 'Solo se aceptan archivos PDF');
    return;
  }

  // Validate size (50MB)
  if (file.size > 50 * 1024 * 1024) {
    showStepError('step-governance', 'El archivo excede el límite de 50MB');
    return;
  }

  selectedFile = file;
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  dropzone.classList.add('hidden');
  fileInfo.classList.remove('hidden');
  btnVerify.disabled = false;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// ════════════════════════════════════════════════════════════════
// T&C VERSION SELECTOR
// ════════════════════════════════════════════════════════════════
tosSelect.addEventListener('change', () => {
  const v = tosSelect.value;
  if (v === '2.0') {
    tosTag.textContent = '✓ Vigente';
    tosTag.className = 'form-tag form-tag--ok';
  } else if (v === '1.5') {
    tosTag.textContent = '⚠ Expirada';
    tosTag.className = 'form-tag form-tag--warn';
  } else {
    tosTag.textContent = '✗ Requerido';
    tosTag.className = 'form-tag form-tag--error';
  }
});

// ════════════════════════════════════════════════════════════════
// PIPELINE EXECUTION
// ════════════════════════════════════════════════════════════════
btnVerify.addEventListener('click', () => startPipeline());

btnReset.addEventListener('click', () => resetAll());

async function startPipeline() {
  // Lock UI
  btnVerify.classList.add('btn--loading');
  btnVerify.disabled = true;
  btnReset.classList.add('hidden');
  resultsPanel.classList.add('hidden');

  // Reset all steps
  $$('.step').forEach((s) => {
    s.className = 'step';
    s.querySelector('.step__badge').textContent = 'Pendiente';
    const detail = s.querySelector('.step__detail');
    detail.classList.add('hidden');
    detail.innerHTML = '';
  });

  // Start timer
  const startTime = Date.now();
  pipelineTimer.classList.remove('hidden');
  timerInterval = setInterval(() => {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    pipelineTimer.textContent = `${elapsed}s`;
  }, 50);

  const tramiteId = $('#tramiteId').value || 'PERM-CONST-2026-00123';
  const requiredTitle = $('#requiredTitle').value;
  const tosVersion = tosSelect.value;

  try {
    // ── STEP 1: Legal Governance ──────────────────────
    await runStep('step-governance', 300, () => {
      if (!tosVersion) {
        throw {
          step: 'governance',
          code: 403,
          error: 'LEGAL_GOVERNANCE_REJECTED',
          message: 'Debe aceptar los Términos y Condiciones versión 2.0. Su versión aceptada es: ninguna.',
          action: 'ACCEPT_TERMS_AND_CONDITIONS',
        };
      }
      if (tosVersion !== '2.0') {
        throw {
          step: 'governance',
          code: 403,
          error: 'LEGAL_GOVERNANCE_REJECTED',
          message: `Debe aceptar los Términos y Condiciones versión 2.0. Su versión aceptada es: ${tosVersion}.`,
          action: 'ACCEPT_TERMS_AND_CONDITIONS',
        };
      }
      return {
        detail: `T&C Versión: ${tosVersion}\nEstado: ✓ Aceptados y vigentes\nGuard: LegalGovernanceGuard — PASSED`,
      };
    });

    // ── STEP 2: PKI Validation ────────────────────────
    const pkiResult = await runStep('step-pki', randomDelay(400, 700), () => {
      return {
        cedula: '0102030405',
        signerName: 'CARLOS PAUL GARCIA LOPEZ',
        certificateIssuer: 'Security Data S.A.',
        expiresAt: '2027-01-01',
        detail:
          `Firma PKCS#7: ✓ Válida (SHA-256 with RSA)\n` +
          `Certificado X.509:\n` +
          `  CN = CARLOS PAUL GARCIA LOPEZ\n` +
          `  serialNumber = 0102****05\n` +
          `  O  = PERSONA NATURAL\n` +
          `  C  = EC\n` +
          `Emisor: Security Data S.A.\n` +
          `Cadena de confianza: ✓ CA acreditada ARCOTEL\n` +
          `Expiración: 2027-01-01 ✓ Vigente`,
      };
    });

    // ── STEP 3: Competency Check ──────────────────────
    const titleLabels = {
      ARCHITECT: 'Arquitecto',
      CIVIL_ENGINEER: 'Ingeniero Civil',
      ELECTRICAL_ENGINEER: 'Ingeniero Eléctrico',
      ENVIRONMENTAL_ENGINEER: 'Ingeniero Ambiental',
      TOPOGRAPHER: 'Topógrafo',
      URBAN_PLANNER: 'Planificador Urbano',
    };

    const compResult = await runStep('step-competency', randomDelay(500, 800), () => {
      // Mock: only ARCHITECT matches the demo cédula
      if (requiredTitle !== 'ARCHITECT') {
        throw {
          step: 'competency',
          code: 403,
          error: 'COMPETENCY_VALIDATION_FAILED',
          message: `El firmante no posee el título profesional requerido: ${titleLabels[requiredTitle]}`,
          details: {
            requiredTitle: titleLabels[requiredTitle],
            actualTitle: 'Arquitecto (no coincide con el requerido)',
          },
        };
      }
      return {
        registeredTitle: 'ARCHITECT',
        registrationNumber: 'REG-2020-001234',
        institutionName: 'Universidad de Cuenca',
        detail:
          `Consulta SENECYT:\n` +
          `  Cédula: 0102****05\n` +
          `  Título: Arquitecto ✓\n` +
          `  Registro: REG-2020-001234\n` +
          `  Institución: Universidad de Cuenca\n` +
          `  Estado: ACTIVO\n` +
          `Competencia: ✓ Habilitado para trámites de construcción`,
      };
    });

    // ── STEP 4: SHA-256 Hashing ───────────────────────
    const mockHash = generateMockHash();
    const mockFingerprint = generateMockHash();

    await runStep('step-hashing', randomDelay(150, 300), () => {
      return {
        detail:
          `Algoritmo: SHA-256 (crypto nativo Node.js)\n` +
          `Input: Buffer PDF (${formatBytes(selectedFile?.size || 245760)})\n` +
          `Hash:  ${mockHash}\n\n` +
          `Fingerprint compuesto:\n` +
          `  = SHA256(hash + tramiteId + timestamp)\n` +
          `  = ${mockFingerprint}\n\n` +
          `⛔ LOPDP: Solo el hash irá a blockchain.\n` +
          `   El PDF con datos personales se queda en la BD.`,
      };
    });

    // ── STEP 5: BullMQ Queue ──────────────────────────
    const jobId = `blockchain-${tramiteId}`;

    await runStep('step-queue', randomDelay(200, 400), () => {
      return {
        detail:
          `Cola: blockchain-registration\n` +
          `Job ID: ${jobId}\n` +
          `Payload:\n` +
          `  tramiteId: "${tramiteId}"\n` +
          `  pdfHash: "${mockHash.substring(0, 24)}..."\n` +
          `  enqueuedAt: "${new Date().toISOString()}"\n\n` +
          `Config:\n` +
          `  attempts: 3\n` +
          `  backoff: exponential (2s → 4s → 8s)\n` +
          `  priority: 1 (normal)\n\n` +
          `→ HTTP Response: 202 Accepted`,
      };
    });

    // ── STEP 6: Blockchain (async simulation) ─────────
    const mockTxHash = '0x' + generateMockHash();
    const blockNumber = Math.floor(Math.random() * 1000000) + 18000000;

    await runStep('step-blockchain', randomDelay(1500, 2500), () => {
      return {
        detail:
          `⏳ Worker BullMQ procesando...\n` +
          `Smart Contract: 0x742d...2bD18\n` +
          `Función: registerDocument("${tramiteId}", hash)\n` +
          `───────────────────────────────\n` +
          `✅ Transacción confirmada:\n` +
          `  txHash: ${mockTxHash.substring(0, 42)}...\n` +
          `  Bloque: #${blockNumber.toLocaleString()}\n` +
          `  Gas: 47,832 wei\n` +
          `  Timestamp: ${new Date().toISOString()}\n\n` +
          `BD actualizada: status = VERIFIED_IMMUTABLE`,
      };
    });

    // ── SUCCESS: Show results ─────────────────────────
    stopTimer();
    const totalTime = pipelineTimer.textContent;

    showResults({
      tramiteId,
      status: 'VERIFIED_IMMUTABLE',
      pdfHash: mockHash,
      fingerprint: mockFingerprint,
      signerName: pkiResult.signerName,
      professionalTitle: titleLabels[compResult.registeredTitle],
      certificateIssuer: pkiResult.certificateIssuer,
      txHash: mockTxHash,
      blockNumber,
      jobId,
      totalTime,
    });

  } catch (err) {
    stopTimer();
    if (err.step) {
      // Expected validation error — already shown in the step
    } else {
      console.error('Unexpected error:', err);
    }
  }

  // Unlock UI
  btnVerify.classList.remove('btn--loading');
  btnReset.classList.remove('hidden');
}

// ════════════════════════════════════════════════════════════════
// STEP RUNNER
// ════════════════════════════════════════════════════════════════
async function runStep(stepId, delayMs, fn) {
  const stepEl = $(`#${stepId}`);

  // Set active
  stepEl.className = 'step step--active';
  stepEl.querySelector('.step__badge').textContent = 'Procesando...';

  // Wait for simulated processing
  await sleep(delayMs);

  try {
    const result = fn();

    // Success
    stepEl.className = 'step step--success';
    stepEl.querySelector('.step__badge').textContent = '✓ Completado';

    if (result.detail) {
      const detailEl = stepEl.querySelector('.step__detail');
      detailEl.textContent = result.detail;
      detailEl.classList.remove('hidden');
    }

    return result;
  } catch (err) {
    // Error
    stepEl.className = 'step step--error';
    stepEl.querySelector('.step__badge').textContent = `✗ Error ${err.code || ''}`;

    const detailEl = stepEl.querySelector('.step__detail');
    detailEl.textContent =
      `ERROR: ${err.error || 'UNKNOWN'}\n` +
      `Mensaje: ${err.message}\n` +
      (err.action ? `Acción: ${err.action}\n` : '') +
      (err.details ? `\nDetalles:\n${JSON.stringify(err.details, null, 2)}` : '');
    detailEl.classList.remove('hidden');

    throw err;
  }
}

function showStepError(stepId, message) {
  const stepEl = $(`#${stepId}`);
  stepEl.className = 'step step--error';
  stepEl.querySelector('.step__badge').textContent = '✗ Error';
  const detailEl = stepEl.querySelector('.step__detail');
  detailEl.textContent = message;
  detailEl.classList.remove('hidden');
}

// ════════════════════════════════════════════════════════════════
// RESULTS PANEL
// ════════════════════════════════════════════════════════════════
function showResults(data) {
  const cards = [
    { label: 'ID del Trámite', value: data.tramiteId, css: 'result-card__value--indigo' },
    { label: 'Estado Final', value: data.status, css: 'result-card__value--highlight' },
    { label: 'Firmante', value: data.signerName },
    { label: 'Título Profesional', value: data.professionalTitle },
    { label: 'Emisor del Certificado', value: data.certificateIssuer },
    { label: 'Hash SHA-256 del PDF', value: data.pdfHash },
    { label: 'Fingerprint Compuesto', value: data.fingerprint },
    { label: 'Blockchain TxHash', value: data.txHash, css: 'result-card__value--indigo' },
    { label: 'Número de Bloque', value: `#${data.blockNumber.toLocaleString()}` },
    { label: 'Job BullMQ', value: data.jobId },
    { label: 'Tiempo Total', value: data.totalTime, css: 'result-card__value--highlight' },
    { label: 'Procesado', value: new Date().toLocaleString('es-EC') },
  ];

  resultsGrid.innerHTML = cards
    .map(
      (c, i) => `
      <div class="result-card" style="animation-delay: ${i * 0.05}s">
        <div class="result-card__label">${c.label}</div>
        <div class="result-card__value ${c.css || ''}">${c.value}</div>
      </div>
    `,
    )
    .join('');

  resultsPanel.classList.remove('hidden');
  resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ════════════════════════════════════════════════════════════════
// RESET
// ════════════════════════════════════════════════════════════════
function resetAll() {
  // Reset steps
  $$('.step').forEach((s) => {
    s.className = 'step';
    s.querySelector('.step__badge').textContent = 'Pendiente';
    const detail = s.querySelector('.step__detail');
    detail.classList.add('hidden');
    detail.innerHTML = '';
  });

  // Reset UI
  resultsPanel.classList.add('hidden');
  pipelineTimer.classList.add('hidden');
  pipelineTimer.textContent = '0.00s';
  btnReset.classList.add('hidden');
  btnVerify.disabled = !selectedFile;

  // Reset T&C
  tosSelect.value = '2.0';
  tosTag.textContent = '✓ Vigente';
  tosTag.className = 'form-tag form-tag--ok';
}

// ════════════════════════════════════════════════════════════════
// UTILITIES
// ════════════════════════════════════════════════════════════════
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateMockHash() {
  const chars = '0123456789abcdef';
  let hash = '';
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * 16)];
  }
  return hash;
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}
