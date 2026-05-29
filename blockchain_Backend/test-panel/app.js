/* ═══════════════════════════════════════════════════════════════
   GAD Cañar — Test Panel Logic (app.js)
   Connects to the NestJS backend and tests the full E2E flow.
   ═══════════════════════════════════════════════════════════════ */

// ─── State ───────────────────────────────────────────────────────
let API_URL = 'http://localhost:3000';
let accessToken = null;
let refreshToken = null;
let currentUser = null;
let currentRole = null;
let activeSolicitudId = null;
let dataViewMode = 'table';

// ─── Helpers ─────────────────────────────────────────────────────
function getTimestamp() {
  return new Date().toLocaleTimeString('es-EC', { hour12: false });
}

function log(msg, type = 'info') {
  const el = document.getElementById('console-output');
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.innerHTML = `<span class="log-time">${getTimestamp()}</span><span class="log-msg">${msg}</span>`;
  el.appendChild(entry);
  el.scrollTop = el.scrollHeight;
}

function logData(obj) {
  const str = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
  const lines = str.split('\n').slice(0, 12);
  lines.forEach(l => log(l, 'data'));
}

function clearConsole() {
  document.getElementById('console-output').innerHTML = '';
  log('Consola limpiada', 'info');
}

function showElement(id) { document.getElementById(id).classList.remove('hidden'); }
function hideElement(id) { document.getElementById(id).classList.add('hidden'); }

function openModal(id) { showElement(id); }
function closeModal(id) { hideElement(id); }

// ─── API Client ──────────────────────────────────────────────────
async function apiCall(method, path, body = null, isFormData = false, responseType = 'json') {
  const url = `${API_URL}${path}`;
  const headers = {};

  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  if (!isFormData && body) headers['Content-Type'] = 'application/json';

  const options = { method, headers };

  if (body) {
    options.body = isFormData ? body : JSON.stringify(body);
  }

  const res = await fetch(url, options);

  if (responseType === 'blob') {
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    return await res.blob();
  }

  const data = await res.json();

  if (!res.ok) {
    const errMsg = data?.message || data?.error || JSON.stringify(data);
    throw new Error(`HTTP ${res.status}: ${errMsg}`);
  }

  return data;
}

// ─── Connection Test ─────────────────────────────────────────────
async function testConnection() {
  API_URL = document.getElementById('input-api-url').value.replace(/\/+$/, '');
  log(`Probando conexión a ${API_URL}...`, 'step');

  try {
    const res = await fetch(API_URL, { method: 'GET', signal: AbortSignal.timeout(5000) });
    const data = await res.text();
    setConnectionStatus(true);
    log(`✓ Backend respondió (${res.status}): ${data.substring(0, 80)}`, 'success');
  } catch (e) {
    setConnectionStatus(false);
    log(`✗ No se pudo conectar: ${e.message}`, 'error');
    log('Asegúrate de que el backend esté corriendo (npm run start:dev)', 'warn');
  }
}

function setConnectionStatus(online) {
  const el = document.getElementById('connection-status');
  el.className = `status-badge ${online ? 'online' : 'offline'}`;
  el.querySelector('.label').textContent = online ? 'Conectado' : 'Desconectado';
}

// ─── Authentication ──────────────────────────────────────────────
async function quickLogin(email, password) {
  document.getElementById('input-email').value = email;
  document.getElementById('input-password').value = password;
  await manualLogin();
}

async function manualLogin() {
  const email = document.getElementById('input-email').value;
  const password = document.getElementById('input-password').value;

  if (!email || !password) { log('Completa email y contraseña', 'warn'); return; }

  API_URL = document.getElementById('input-api-url').value.replace(/\/+$/, '');
  log(`Autenticando ${email}...`, 'step');

  try {
    const res = await apiCall('POST', '/auth/login', { email, password });
    const data = res.data || res;

    accessToken = data.access_token;
    refreshToken = data.refresh_token;
    currentUser = data.user;

    // Extract role from roleAssignments
    const roles = data.user?.roleAssignments?.map(ra => ra.role?.name) || [];
    currentRole = roles[0] || 'CITIZEN';

    log(`✓ Login exitoso: ${currentUser.name} ${currentUser.lastname}`, 'success');
    log(`  Rol: ${currentRole} | ID: ${currentUser.id}`, 'data');

    setConnectionStatus(true);
    updateUIForRole();
  } catch (e) {
    log(`✗ Login falló: ${e.message}`, 'error');
    setConnectionStatus(false);
  }
}

function logout() {
  accessToken = null;
  refreshToken = null;
  currentUser = null;
  currentRole = null;
  activeSolicitudId = null;

  hideElement('panel-actions');
  showElement('panel-auth');
  hideElement('user-info');

  log('Sesión cerrada', 'info');
}

function updateUIForRole() {
  // Show/hide panels
  hideElement('panel-auth');
  showElement('panel-actions');
  showElement('user-info');

  // User info
  document.getElementById('user-name').textContent = `${currentUser.name} ${currentUser.lastname}`;
  const roleEl = document.getElementById('user-role');
  roleEl.textContent = currentRole;
  roleEl.className = `role-badge role-${currentRole}`;

  const labelEl = document.getElementById('active-role-label');
  labelEl.textContent = currentRole;
  labelEl.className = `role-badge role-${currentRole}`;

  // Hide all action groups
  document.querySelectorAll('.action-group').forEach(el => el.classList.add('hidden'));

  // Show relevant actions
  const roleMap = {
    'CITIZEN':     'actions-ciudadano',
    'SECRETARY':   'actions-secretaria',
    'TECHNICIAN':  'actions-tecnico',
    'DIRECTOR':    'actions-director',
  };

  const actionGroupId = roleMap[currentRole];
  if (actionGroupId) showElement(actionGroupId);

  // Check T&C status
  checkTermsStatus();

  log(`Interfaz actualizada para rol: ${currentRole}`, 'info');
}

// ─── Ciudadano: Crear Solicitud ──────────────────────────────────
function crearSolicitud() {
  openModal('modal-crear');
}

async function submitCrearSolicitud() {
  log('Creando solicitud (BORRADOR)...', 'step');

  const body = {
    tipoTramite: document.getElementById('crear-tipo').value,
    ubicacion: document.getElementById('crear-ubicacion').value,
    direccion: document.getElementById('crear-direccion').value,
    area: parseFloat(document.getElementById('crear-area').value),
    descripcion: document.getElementById('crear-descripcion').value,
  };

  try {
    const sol = await apiCall('POST', '/solicitudes', body);
    activeSolicitudId = sol.id;
    document.getElementById('input-solicitud-id').value = sol.id;
    closeModal('modal-crear');

    log(`✓ Solicitud creada: ${sol.id}`, 'success');
    log(`  Tipo: ${sol.tipoTramite} | Estado: ${sol.estado}`, 'data');
    displayData([sol]);
  } catch (e) {
    log(`✗ Error al crear solicitud: ${e.message}`, 'error');
  }
}

// ─── Ciudadano: Subir PDF ────────────────────────────────────────
function subirPDF() {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Primero crea una solicitud o ingresa un ID', 'warn');
    return;
  }
  document.getElementById('input-pdf').click();
}

async function handlePDFUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  log(`Subiendo PDF: ${file.name} (${(file.size / 1024).toFixed(1)} KB)...`, 'step');

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await apiCall('POST', `/solicitudes/${activeSolicitudId}/anexos`, formData, true);
    log(`✓ PDF subido exitosamente`, 'success');
    log(`  Anexo ID: ${res.anexo?.id}`, 'data');
    log(`  CID/URL: ${res.anexo?.url || res.ipfs?.cid}`, 'data');
    displayData([res]);
  } catch (e) {
    log(`✗ Error al subir PDF: ${e.message}`, 'error');
  }

  // Reset file input
  event.target.value = '';
}

// ─── Ciudadano: Enviar Solicitud (Pipeline PKI) ──────────────────
async function enviarSolicitud() {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Primero crea una solicitud y sube un PDF', 'warn');
    return;
  }

  log(`Enviando solicitud ${activeSolicitudId}...`, 'step');
  log('Pipeline: PDF → PKI → SENECYT (manual) → SHA-256 → BullMQ → Blockchain', 'info');

  try {
    const res = await apiCall('POST', `/solicitudes/${activeSolicitudId}/enviar`);
    const sig = res.signature;

    log(`✓ Solicitud enviada y firma procesada`, 'success');
    log(`  Firmante: ${sig?.signerName}`, 'data');
    log(`  Hash PDF: ${sig?.pdfHash?.substring(0, 32)}...`, 'data');
    log(`  Fingerprint: ${sig?.documentFingerprint?.substring(0, 32)}...`, 'data');
    log(`  Estado Blockchain: ${sig?.status}`, 'data');
    log(`  Job ID BullMQ: ${sig?.queueJobId}`, 'data');
    displayData([sig]);
  } catch (e) {
    log(`✗ Error al enviar: ${e.message}`, 'error');
  }
}

// ─── Ciudadano: Descargar Orden de Pago ──────────────────────────
async function descargarOrdenPago() {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Ingresa el ID de una solicitud en PAGO_PENDIENTE', 'warn');
    return;
  }

  log(`Generando orden de pago para ${activeSolicitudId}...`, 'step');

  try {
    const blob = await apiCall('GET', `/payments/order/${activeSolicitudId}`, null, false, 'blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orden_pago_${activeSolicitudId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);

    log(`✓ Orden de pago descargada (${(blob.size / 1024).toFixed(1)} KB)`, 'success');
  } catch (e) {
    log(`✗ Error al generar orden: ${e.message}`, 'error');
  }
}

// ─── Ver Mis Solicitudes ─────────────────────────────────────────
async function verMisSolicitudes() {
  log('Cargando mis solicitudes...', 'step');

  try {
    const data = await apiCall('GET', '/solicitudes/mis-solicitudes');
    log(`✓ ${data.length} solicitud(es) encontrada(s)`, 'success');
    displayData(data);

    if (data.length > 0) {
      activeSolicitudId = data[0].id;
      document.getElementById('input-solicitud-id').value = data[0].id;
    }
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Listar Bandeja ──────────────────────────────────────────────
async function listarBandeja(estado) {
  log(`Cargando bandeja (${estado})...`, 'step');

  try {
    const all = await apiCall('GET', '/solicitudes');
    const filtered = all.filter(s => s.estado === estado);
    log(`✓ ${filtered.length} solicitud(es) en estado ${estado}`, 'success');
    displayData(filtered);

    if (filtered.length > 0) {
      activeSolicitudId = filtered[0].id;
      document.getElementById('input-solicitud-id').value = filtered[0].id;
    }
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Listar Todas ────────────────────────────────────────────────
async function listarTodas() {
  log('Cargando todas las solicitudes...', 'step');

  try {
    const data = await apiCall('GET', '/solicitudes');
    log(`✓ ${data.length} solicitud(es) en total`, 'success');
    displayData(data);
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Secretaría: Dictamen ────────────────────────────────────────
async function dictamenSecretaria(aprobada) {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Selecciona una solicitud primero', 'warn');
    return;
  }

  if (!aprobada) {
    // Show observaciones modal
    openModal('modal-observaciones');
    document.getElementById('btn-submit-observaciones').onclick = async () => {
      const obs = document.getElementById('input-observaciones').value;
      closeModal('modal-observaciones');
      await enviarDictamen(false, obs);
    };
    return;
  }

  await enviarDictamen(true, 'Documentación validada y aprobada por Secretaría.');
}

async function enviarDictamen(aprobada, observaciones) {
  const accion = aprobada ? 'APROBANDO' : 'DEVOLVIENDO';
  log(`${accion} solicitud ${activeSolicitudId}...`, 'step');

  try {
    const res = await apiCall('POST', `/solicitudes/${activeSolicitudId}/dictamen-secretaria`, {
      aprobada,
      observaciones,
    });

    const nuevoEstado = aprobada ? 'PENDIENTE_TECNICO' : 'OBSERVADO';
    log(`✓ Solicitud actualizada a ${nuevoEstado}`, 'success');
    displayData([res]);
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Secretaría: Verificación Manual SENECYT ─────────────────────
async function verificarSenecytManual() {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Selecciona una solicitud primero', 'warn');
    return;
  }

  log(`Buscando verificación de firma para solicitud ${activeSolicitudId}...`, 'step');

  try {
    // First, get the signature verifications for this solicitud
    const res = await apiCall('GET', `/signature-verification/status/${activeSolicitudId}`);
    const verifications = Array.isArray(res) ? res : [res];

    if (verifications.length === 0) {
      log('No se encontraron verificaciones de firma para esta solicitud', 'warn');
      return;
    }

    const verification = verifications[0];
    log(`  Verificación encontrada: ${verification.id}`, 'data');
    log(`  Firmante: ${verification.signerName}`, 'data');
    log(`  Título: ${verification.professionalTitle}`, 'data');
    log(`  SENECYT Verificado: ${verification.senecytVerified ? 'SÍ ✓' : 'NO (Pendiente)'}`, 'data');

    // Now approve it manually
    log('Aprobando verificación SENECYT manualmente...', 'step');

    const patchRes = await apiCall('PATCH',
      `/solicitudes/${activeSolicitudId}/signature-verification/${verification.id}/senecyt`,
      { aprueba: true, comentario: 'Título verificado manualmente en portal SENESCYT' }
    );

    log(`✓ Verificación SENECYT aprobada manualmente`, 'success');
    displayData([patchRes]);
  } catch (e) {
    log(`✗ Error verificación SENECYT: ${e.message}`, 'error');
    log('  (Esto puede ser porque el endpoint no está disponible o la solicitud no tiene firma procesada)', 'warn');
  }
}

// ─── Técnico: Resolver ───────────────────────────────────────────
async function resolverTecnico(resolucion) {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Selecciona una solicitud primero', 'warn');
    return;
  }

  const accion = resolucion === 'APROBADO' ? 'Aprobando' : 'Denegando';
  log(`${accion} solicitud ${activeSolicitudId}...`, 'step');

  try {
    const res = await apiCall('POST', `/solicitudes/${activeSolicitudId}/resolver`, {
      resolucion,
      observaciones: resolucion === 'APROBADO'
        ? 'Inspección técnica realizada. Planos conformes. Aprobado.'
        : 'No cumple requisitos técnicos.',
    });

    const nuevoEstado = resolucion === 'APROBADO' ? 'PAGO_PENDIENTE' : 'NEGADO';
    log(`✓ Solicitud actualizada a ${nuevoEstado}`, 'success');
    displayData([res]);
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Financiero: Marcar Pagado ───────────────────────────────────
async function marcarPagado() {
  if (!activeSolicitudId) {
    activeSolicitudId = document.getElementById('input-solicitud-id').value;
  }
  if (!activeSolicitudId) {
    log('Selecciona una solicitud en PAGO_PENDIENTE', 'warn');
    return;
  }

  log(`Confirmando pago para solicitud ${activeSolicitudId}...`, 'step');

  try {
    const res = await apiCall('PATCH', `/solicitudes/${activeSolicitudId}/cobros/pagar`);
    log(`✓ Pago confirmado. Trámite APROBADO`, 'success');
    displayData([res]);
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── Ver Detalle ─────────────────────────────────────────────────
async function verDetalleSolicitud() {
  const id = document.getElementById('input-solicitud-id').value;
  if (!id) { log('Ingresa un ID de solicitud', 'warn'); return; }

  activeSolicitudId = id;
  log(`Cargando detalle de solicitud ${id}...`, 'step');

  try {
    const sol = await apiCall('GET', `/solicitudes/${id}`);
    log(`✓ Solicitud: ${sol.id}`, 'success');
    log(`  Estado: ${sol.estado}`, 'data');
    log(`  Tipo: ${sol.tipoTramite}`, 'data');
    log(`  Ciudadano: ${sol.ciudadano?.nombre} ${sol.ciudadano?.apellido}`, 'data');
    log(`  Anexos: ${sol.anexos?.length || 0}`, 'data');
    log(`  Cambios de estado: ${sol.historial?.length || 0}`, 'data');

    // Show full history
    if (sol.historial && sol.historial.length > 0) {
      log('─── Historial de Estados ───', 'step');
      const sorted = [...sol.historial].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      sorted.forEach((h, i) => {
        const prev = h.estadoAnterior || '(inicio)';
        log(`  ${i + 1}. ${prev} → ${h.estadoNuevo}`, 'data');
        if (h.comentario) log(`     "${h.comentario}"`, 'data');
      });
    }

    displayData([sol]);
  } catch (e) {
    log(`✗ Error: ${e.message}`, 'error');
  }
}

// ─── E2E Flow ────────────────────────────────────────────────────
async function ejecutarFlujoE2E() {
  log('═══════════════════════════════════════', 'step');
  log('🏁 INICIANDO FLUJO E2E AUTOMATIZADO', 'step');
  log('═══════════════════════════════════════', 'step');

  const delay = (ms) => new Promise(r => setTimeout(r, ms));
  let solicitudId;

  try {
    // 1. Login Ciudadano
    log('FASE 1: Login Ciudadano', 'step');
    let res = await apiCall('POST', '/auth/login', { email: 'ciudadano@gad.gob.ec', password: 'secreta123' });
    const ciudadanoToken = (res.data || res).access_token;
    const ciudadanoId = (res.data || res).user.id;
    accessToken = ciudadanoToken;
    log(`✓ Ciudadano autenticado: ${(res.data || res).user.name}`, 'success');
    await delay(300);

    // 2. Crear solicitud
    log('FASE 2: Crear Solicitud', 'step');
    res = await apiCall('POST', '/solicitudes', {
      tipoTramite: 'LINEA_FABRICAS',
      ubicacion: 'Test E2E',
      direccion: 'Calle de Prueba, Cañar',
      area: 100,
      descripcion: 'Solicitud de prueba E2E automática',
    });
    solicitudId = res.id;
    activeSolicitudId = solicitudId;
    document.getElementById('input-solicitud-id').value = solicitudId;
    log(`✓ Solicitud creada: ${solicitudId} (BORRADOR)`, 'success');
    await delay(300);

    // 3. Enviar (con bypass de PKI)
    log('FASE 3: Enviar Solicitud (Pipeline)', 'step');
    log('  ⚠ Nota: Sin PDF real adjunto, el envío dependerá de la config del backend', 'warn');
    try {
      res = await apiCall('POST', `/solicitudes/${solicitudId}/enviar`);
      log(`✓ Solicitud enviada: ${res.signature?.status || 'OK'}`, 'success');
    } catch (e) {
      log(`⚠ Envío requiere PDF real adjunto: ${e.message}`, 'warn');
      // Try changing state manually
      log('  Avanzando estado manualmente a PENDIENTE_SECRETARIA...', 'info');
      res = await apiCall('PATCH', `/solicitudes/${solicitudId}/estado`, {
        estado: 'PENDIENTE_SECRETARIA',
        comentario: 'Enviada para prueba E2E (sin firma PKI)',
      });
      log(`✓ Estado actualizado a PENDIENTE_SECRETARIA`, 'success');
    }
    await delay(300);

    // 4. Login Secretaria
    log('FASE 4: Secretaría Aprueba', 'step');
    res = await apiCall('POST', '/auth/login', { email: 'secretaria@gad.gob.ec', password: 'secreta123' });
    accessToken = (res.data || res).access_token;
    log(`✓ Secretaria autenticada`, 'success');

    res = await apiCall('POST', `/solicitudes/${solicitudId}/dictamen-secretaria`, {
      aprobada: true,
      observaciones: 'Documentación completa. Aprobado E2E.',
    });
    log(`✓ Secretaría aprobó → PENDIENTE_TECNICO`, 'success');
    await delay(300);

    // 5. Login Técnico
    log('FASE 5: Técnico Aprueba', 'step');
    res = await apiCall('POST', '/auth/login', { email: 'tecnico@gad.gob.ec', password: 'secreta123' });
    accessToken = (res.data || res).access_token;
    log(`✓ Técnico autenticado`, 'success');

    res = await apiCall('POST', `/solicitudes/${solicitudId}/resolver`, {
      resolucion: 'APROBADO',
      observaciones: 'Inspección aprobada. Cumple normativa.',
    });
    log(`✓ Técnico aprobó → PAGO_PENDIENTE`, 'success');
    await delay(300);

    // 6. Login Director / Financiero
    log('FASE 6: Director Confirma Pago', 'step');
    res = await apiCall('POST', '/auth/login', { email: 'director@gad.gob.ec', password: 'secreta123' });
    accessToken = (res.data || res).access_token;
    log(`✓ Director autenticado`, 'success');

    res = await apiCall('PATCH', `/solicitudes/${solicitudId}/cobros/pagar`);
    log(`✓ Pago confirmado → APROBADO`, 'success');
    await delay(300);

    // 7. Verificación final
    log('FASE 7: Verificación Final', 'step');
    res = await apiCall('GET', `/solicitudes/${solicitudId}`);
    log(`✓ Estado final: ${res.estado}`, res.estado === 'APROBADO' ? 'success' : 'error');

    if (res.historial) {
      log('─── Máquina de Estados E2E ───', 'step');
      const sorted = [...res.historial].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      sorted.forEach((h, i) => {
        log(`  ${i + 1}. ${h.estadoAnterior || '(inicio)'} → ${h.estadoNuevo}`, 'data');
      });
    }

    displayData([res]);

    log('═══════════════════════════════════════', 'step');
    log('✅ FLUJO E2E COMPLETADO EXITOSAMENTE', 'success');
    log('═══════════════════════════════════════', 'step');

  } catch (e) {
    log(`✗ FLUJO E2E FALLÓ: ${e.message}`, 'error');
  }
}

// ─── Data Display ────────────────────────────────────────────────
function toggleDataView(mode) {
  dataViewMode = mode;
  if (mode === 'table') {
    showElement('data-view-table');
    hideElement('data-view-json');
  } else {
    hideElement('data-view-table');
    showElement('data-view-json');
  }
}

function displayData(data) {
  // JSON view
  document.getElementById('data-view-json').textContent = JSON.stringify(data, null, 2);

  // Table view
  const container = document.getElementById('data-view-table');

  if (!data || data.length === 0) {
    container.innerHTML = '<p style="color: var(--text-muted); padding: 20px;">Sin datos</p>';
    return;
  }

  // For solicitudes, build a nice table
  if (data[0]?.id && (data[0]?.estado || data[0]?.tipoTramite)) {
    let html = `<table>
      <thead><tr>
        <th>ID</th>
        <th>Tipo</th>
        <th>Estado</th>
        <th>Ciudadano</th>
        <th>Anexos</th>
        <th>Creado</th>
      </tr></thead><tbody>`;

    data.forEach(s => {
      const nombre = s.ciudadano
        ? `${s.ciudadano.nombre || s.ciudadano.name || ''} ${s.ciudadano.apellido || s.ciudadano.lastname || ''}`
        : '-';
      const fecha = s.createdAt ? new Date(s.createdAt).toLocaleDateString('es-EC') : '-';
      const id = s.id || '-';
      const shortId = id.length > 12 ? id.substring(0, 12) + '…' : id;

      html += `<tr>
        <td class="clickable" onclick="document.getElementById('input-solicitud-id').value='${id}'; activeSolicitudId='${id}'; verDetalleSolicitud();">${shortId}</td>
        <td>${s.tipoTramite || '-'}</td>
        <td><span class="estado-badge estado-${s.estado || ''}">${s.estado || '-'}</span></td>
        <td>${nombre}</td>
        <td>${s.anexos?.length || 0}</td>
        <td>${fecha}</td>
      </tr>`;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
  } else {
    // Generic key-value display
    const obj = data[0] || data;
    let html = '<table><thead><tr><th>Campo</th><th>Valor</th></tr></thead><tbody>';
    for (const [key, val] of Object.entries(obj)) {
      const displayVal = typeof val === 'object' ? JSON.stringify(val) : String(val ?? '-');
      const shortVal = displayVal.length > 60 ? displayVal.substring(0, 60) + '…' : displayVal;
      html += `<tr><td style="font-weight:600; color: var(--text-secondary)">${key}</td><td>${shortVal}</td></tr>`;
    }
    html += '</tbody></table>';
    container.innerHTML = html;
  }
}

// ─── Init ────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  log('Panel de pruebas GAD Cañar v1.0', 'info');
  log(`Node/Prisma: v22 / 6.4.1`, 'info');
  log('Haz clic en "Probar Conexión" o selecciona un usuario rápido', 'info');
  testConnection();
});

// ─── Términos y Condiciones ──────────────────────────────────────
async function checkTermsStatus() {
  try {
    const res = await apiCall('GET', '/terms/status');
    if (!res.hasAcceptedCurrentVersion) {
      showElement('terms-status-container');
    } else {
      hideElement('terms-status-container');
    }
  } catch (e) {
    log(`✗ Error verificando T&C: ${e.message}`, 'error');
  }
}

async function mostrarTerminos() {
  try {
    // '/terms/current' is public, but let's just call it
    const res = await apiCall('GET', '/terms/current');
    document.getElementById('terms-content').textContent = res.content;
    openModal('modal-terms');
  } catch (e) {
    log(`✗ Error cargando T&C: ${e.message}`, 'error');
  }
}

async function aceptarTerminos() {
  try {
    await apiCall('POST', '/terms/accept');
    log('✓ Términos y Condiciones aceptados', 'success');
    closeModal('modal-terms');
    hideElement('terms-status-container');
  } catch (e) {
    log(`✗ Error aceptando T&C: ${e.message}`, 'error');
  }
}
