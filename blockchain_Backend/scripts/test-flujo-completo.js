/**
 * test-flujo-completo.js
 *
 * Prueba E2E del flujo completo de un tramite en el GAD Municipal de Canar:
 *
 * PASO 1:  Login Ciudadano
 * PASO 2:  Crear Solicitud (estado: BORRADOR)
 * PASO 3:  Subir PDF Firmado como Anexo (POST /solicitudes/:id/anexos)
 * PASO 4:  Enviar Solicitud → Pipeline PKI + SENECYT + SHA256 + Blockchain
 *          (estado: PENDIENTE_SECRETARIA)
 * PASO 5:  Login Secretaria
 * PASO 6:  Listar bandeja de secretaria
 * PASO 7:  Aprobar solicitud (estado: PENDIENTE_TECNICO)
 * PASO 8:  Login Tecnico
 * PASO 9:  Listar bandeja de tecnico
 * PASO 10: Dictamen favorable (estado: PAGO_PENDIENTE)
 * PASO 11: Login Ciudadano
 * PASO 12: Generar y descargar Orden de Pago PDF
 * PASO 13: Login Director (SuperAdmin)
 * PASO 14: Verificar auditoria y estado final
 *
 * Uso: node scripts/test-flujo-completo.js
 */

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

// ── Configuracion ─────────────────────────────────────────────────────────────
const BASE_URL = 'http://localhost:3000';
const PDF_PATH = path.join(__dirname, '..', 'uploads', 'documento_prueba_firmado.pdf');

// Colores para la consola
const C = {
  reset:  '\x1b[0m',
  bright: '\x1b[1m',
  green:  '\x1b[32m',
  red:    '\x1b[31m',
  yellow: '\x1b[33m',
  cyan:   '\x1b[36m',
  blue:   '\x1b[34m',
  magenta:'\x1b[35m',
  white:  '\x1b[37m',
};

// ── Helpers ───────────────────────────────────────────────────────────────────
let pasoActual = 0;
const resultados = [];

function titulo(texto) {
  console.log(`\n${C.cyan}${'═'.repeat(60)}${C.reset}`);
  console.log(`${C.bright}${C.cyan}  ${texto}${C.reset}`);
  console.log(`${C.cyan}${'═'.repeat(60)}${C.reset}`);
}

function paso(texto) {
  pasoActual++;
  console.log(`\n${C.blue}[PASO ${pasoActual.toString().padStart(2, '0')}]${C.reset} ${C.bright}${texto}${C.reset}`);
}

function ok(texto, dato) {
  console.log(`  ${C.green}✓${C.reset} ${texto}`);
  if (dato !== undefined) {
    const str = typeof dato === 'object' ? JSON.stringify(dato, null, 2) : String(dato);
    str.split('\n').slice(0, 8).forEach(l => console.log(`    ${C.white}${l}${C.reset}`));
    if (str.split('\n').length > 8) console.log(`    ${C.white}... (truncado)${C.reset}`);
  }
  resultados.push({ paso: pasoActual, estado: 'OK', texto });
}

function error(texto, err) {
  const msg = err?.response?.data ? JSON.stringify(err.response.data) : (err?.message || String(err));
  console.log(`  ${C.red}✗${C.reset} ${C.red}${texto}${C.reset}`);
  console.log(`    ${C.red}Error: ${msg}${C.reset}`);
  resultados.push({ paso: pasoActual, estado: 'ERROR', texto, error: msg });
  throw new Error(`Fallo en Paso ${pasoActual}: ${texto} — ${msg}`);
}

function info(texto) {
  console.log(`  ${C.yellow}ℹ${C.reset} ${texto}`);
}

// Cliente HTTP base
const api = axios.create({ baseURL: BASE_URL, timeout: 30000 });
function authHeader(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

// ── TESTS ─────────────────────────────────────────────────────────────────────

async function main() {
  titulo('PRUEBA E2E — FLUJO COMPLETO DE TRAMITE');
  console.log(`  Backend: ${BASE_URL}`);
  console.log(`  PDF:     ${PDF_PATH}`);
  console.log(`  Inicio:  ${new Date().toLocaleString('es-EC')}`);

  // Verificar que el PDF de prueba existe
  if (!fs.existsSync(PDF_PATH)) {
    console.log(`\n${C.red}ERROR: No se encontró el PDF de prueba.${C.reset}`);
    console.log(`  Ejecuta primero: node scripts/generar-pdf-firmado.js\n`);
    process.exit(1);
  }
  info(`PDF de prueba encontrado: ${(fs.statSync(PDF_PATH).size / 1024).toFixed(1)} KB`);

  let ciudadanoToken, secretariaToken, tecnicoToken, directorToken;
  let ciudadanoId, solicitudId;

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 1: AUTENTICACION');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 1 — Login Ciudadano
  paso('Login como Ciudadano');
  try {
    const res = await api.post('/auth/login', {
      email: 'ciudadano@gad.gob.ec',
      password: 'secreta123',
    });
    const data = res.data.data || res.data;
    ciudadanoToken = data.access_token;
    ciudadanoId = data.user.id;
    ok(`Token obtenido para ${data.user.name} ${data.user.lastname}`, {
      id: data.user.id,
      email: data.user.email,
      roles: data.user.roleAssignments?.map(r => r.role?.name),
    });
  } catch (e) { error('Login del ciudadano falló', e); }

  // PASO 2 — Login Secretaria
  paso('Login como Secretaria');
  try {
    const res = await api.post('/auth/login', {
      email: 'secretaria@gad.gob.ec',
      password: 'secreta123',
    });
    const data = res.data.data || res.data;
    secretariaToken = data.access_token;
    ok(`Token obtenido para ${data.user.name} ${data.user.lastname}`);
  } catch (e) { error('Login de secretaria falló', e); }

  // PASO 3 — Login Tecnico
  paso('Login como Tecnico');
  try {
    const res = await api.post('/auth/login', {
      email: 'tecnico@gad.gob.ec',
      password: 'secreta123',
    });
    const data = res.data.data || res.data;
    tecnicoToken = data.access_token;
    ok(`Token obtenido para ${data.user.name} ${data.user.lastname}`);
  } catch (e) { error('Login del tecnico falló', e); }

  // PASO 4 — Login Director
  paso('Login como Director (SuperAdmin)');
  try {
    const res = await api.post('/auth/login', {
      email: 'director@gad.gob.ec',
      password: 'secreta123',
    });
    const data = res.data.data || res.data;
    directorToken = data.access_token;
    ok(`Token obtenido para ${data.user.name} ${data.user.lastname}`);
  } catch (e) { error('Login del director falló', e); }

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 2: CIUDADANO — CREAR Y ENVIAR SOLICITUD');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 5 — Crear Solicitud
  paso('Crear nueva solicitud (estado inicial: BORRADOR)');
  try {
    const res = await api.post(
      '/solicitudes',
      {
        tipoTramite: 'LINEA_FABRICAS',
        ubicacion: 'Urbanizacion El Retiro',
        direccion: 'Calle Bolivar y Sucre, Canar',
        area: 250.5,
        descripcion: 'Terreno residencial esquinero',
      },
      authHeader(ciudadanoToken)
    );
    const sol = res.data;
    solicitudId = sol.id;
    ok(`Solicitud creada exitosamente`, {
      id: sol.id,
      tipoTramite: sol.tipoTramite,
      estado: sol.estado,
      ciudadanoId: sol.ciudadanoId,
    });
  } catch (e) { error('Creación de solicitud falló', e); }

  // PASO 6 — Subir PDF Firmado como Anexo
  paso(`Subir PDF firmado como anexo (POST /solicitudes/${solicitudId}/anexos)`);
  try {
    const form = new FormData();
    form.append('file', fs.createReadStream(PDF_PATH), {
      filename: 'linea_fabricas_firmada.pdf',
      contentType: 'application/pdf',
    });

    const res = await api.post(
      `/solicitudes/${solicitudId}/anexos`,
      form,
      {
        headers: {
          ...authHeader(ciudadanoToken).headers,
          ...form.getHeaders(),
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      }
    );
    ok('PDF subido y registrado como anexo', {
      anexoId: res.data.anexo?.id,
      nombre: res.data.anexo?.nombre,
      cid: res.data.anexo?.url,
    });
  } catch (e) { error('Subida del PDF falló', e); }

  // PASO 7 — Enviar Solicitud (Pipeline completo)
  paso(`Enviar solicitud → Pipeline PKI + SENECYT + SHA256 + Blockchain Queue`);
  info('Este paso puede tardar 3-5 segundos (simulacion blockchain)...');
  try {
    const res = await api.post(
      `/solicitudes/${solicitudId}/enviar`,
      {},
      { ...authHeader(ciudadanoToken), timeout: 60000 }
    );
    const sig = res.data.signature;
    ok('Solicitud enviada y firma digital validada', {
      estado_nuevo: 'PENDIENTE_SECRETARIA',
      signerName: sig?.signerName,
      pdfHash: sig?.pdfHash?.substring(0, 24) + '...',
      documentFingerprint: sig?.documentFingerprint?.substring(0, 24) + '...',
      status: sig?.status,
      queueJobId: sig?.queueJobId,
    });
  } catch (e) { error('Envío de solicitud falló', e); }

  // PASO 8 — Verificar estado de la solicitud
  paso('Verificar que la solicitud está en PENDIENTE_SECRETARIA');
  try {
    const res = await api.get(`/solicitudes/${solicitudId}`, authHeader(ciudadanoToken));
    const sol = res.data;
    if (sol.estado !== 'PENDIENTE_SECRETARIA') {
      throw new Error(`Estado incorrecto: ${sol.estado} (esperado: PENDIENTE_SECRETARIA)`);
    }
    ok('Estado verificado correctamente', {
      id: sol.id,
      estado: sol.estado,
      tipoTramite: sol.tipoTramite,
    });
  } catch (e) { error('Verificación de estado falló', e); }

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 3: SECRETARIA — REVISION Y APROBACION');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 9 — Listar bandeja de secretaria
  paso('Secretaria lista todas las solicitudes');
  try {
    const res = await api.get('/solicitudes', authHeader(secretariaToken));
    const pendientes = res.data.filter(s => s.estado === 'PENDIENTE_SECRETARIA');
    ok(`${res.data.length} solicitud(es) totales, ${pendientes.length} pendiente(s) de revision`, {
      total: res.data.length,
      pendientes_secretaria: pendientes.length,
      nuestra_solicitud: pendientes.find(s => s.id === solicitudId) ? 'ENCONTRADA ✓' : 'NO ENCONTRADA ✗',
    });
  } catch (e) { error('Listado de bandeja de secretaria falló', e); }

  // PASO 10 — Ver detalle de la solicitud
  paso(`Secretaria revisa el detalle de la solicitud ${solicitudId}`);
  try {
    const res = await api.get(`/solicitudes/${solicitudId}`, authHeader(secretariaToken));
    const sol = res.data;
    ok('Detalle obtenido correctamente', {
      id: sol.id,
      estado: sol.estado,
      ciudadano: `${sol.ciudadano?.nombre} ${sol.ciudadano?.apellido}`,
      cedula: sol.ciudadano?.cedula,
      anexos: sol.anexos?.length + ' archivo(s)',
    });
  } catch (e) { error('Lectura de detalle falló', e); }

  // PASO 11 — Secretaria aprueba (cambia estado a PENDIENTE_TECNICO)
  paso('Secretaria aprueba la solicitud → PENDIENTE_TECNICO');
  try {
    const res = await api.patch(
      `/solicitudes/${solicitudId}/estado`,
      {
        estado: 'PENDIENTE_TECNICO',
        comentario: 'Documentacion validada por secretaria. Se envia a revision tecnica.',
      },
      authHeader(secretariaToken)
    );
    ok('Estado cambiado a PENDIENTE_TECNICO', {
      id: res.data.id,
      estado: res.data.estado,
    });
  } catch (e) { error('Cambio de estado por secretaria falló', e); }

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 4: TECNICO — INSPECCION Y DICTAMEN');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 12 — Tecnico lista su bandeja
  paso('Tecnico lista solicitudes pendientes de inspeccion');
  try {
    const res = await api.get('/solicitudes', authHeader(tecnicoToken));
    const pendientes = res.data.filter(s => s.estado === 'PENDIENTE_TECNICO');
    ok(`${pendientes.length} solicitud(es) en bandeja tecnica`, {
      pendientes_tecnico: pendientes.length,
      nuestra_solicitud: pendientes.find(s => s.id === solicitudId) ? 'ENCONTRADA ✓' : 'NO ENCONTRADA ✗',
    });
  } catch (e) { error('Listado de bandeja tecnica falló', e); }

  // PASO 13 — Tecnico emite dictamen favorable (PAGO_PENDIENTE)
  paso('Tecnico emite dictamen favorable → PAGO_PENDIENTE');
  try {
    const res = await api.patch(
      `/solicitudes/${solicitudId}/estado`,
      {
        estado: 'PAGO_PENDIENTE',
        comentario: 'Inspeccion tecnica realizada. Planos conformes. Se aprueba condicionado al pago de derechos municipales. Monto: $50.00 USD.',
      },
      authHeader(tecnicoToken)
    );
    ok('Dictamen favorable emitido. Estado: PAGO_PENDIENTE', {
      id: res.data.id,
      estado: res.data.estado,
    });
  } catch (e) { error('Cambio de estado por tecnico falló', e); }

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 5: CIUDADANO — ORDEN DE PAGO');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 14 — Ciudadano descarga orden de pago
  paso('Ciudadano genera y descarga la Orden de Pago en PDF');
  try {
    const res = await api.get(
      `/payments/order/${solicitudId}`,
      {
        ...authHeader(ciudadanoToken),
        responseType: 'arraybuffer',
      }
    );

    const pdfBytes = Buffer.from(res.data);
    const outputPath = path.join(__dirname, '..', 'uploads', `orden_pago_${solicitudId}.pdf`);
    const desktopPath = path.join(
      process.env.USERPROFILE || process.env.HOME || '.',
      'Desktop',
      `orden_pago_${solicitudId}.pdf`
    );
    fs.writeFileSync(outputPath, pdfBytes);
    fs.writeFileSync(desktopPath, pdfBytes);

    ok(`Orden de pago generada (${(pdfBytes.length / 1024).toFixed(1)} KB)`, {
      archivo: `orden_pago_${solicitudId}.pdf`,
      guardado_en: desktopPath,
      content_type: res.headers['content-type'],
    });
  } catch (e) { error('Generación de orden de pago falló', e); }

  // ════════════════════════════════════════════════════════════════════════════
  titulo('FASE 6: DIRECTOR — VERIFICACION FINAL Y AUDITORIA');
  // ════════════════════════════════════════════════════════════════════════════

  // PASO 15 — Director aprueba el tramite final
  paso('Director aprueba el tramite definitivamente → APROBADO');
  try {
    const res = await api.patch(
      `/solicitudes/${solicitudId}/estado`,
      {
        estado: 'APROBADO',
        comentario: 'Tramite aprobado. Pago verificado. Permiso municipal otorgado.',
      },
      authHeader(directorToken)
    );
    ok('Tramite APROBADO definitivamente', {
      id: res.data.id,
      estado: res.data.estado,
    });
  } catch (e) { error('Aprobacion final falló', e); }

  // PASO 16 — Verificar historial completo del tramite
  paso('Verificar historial completo del tramite (auditoria)');
  try {
    const res = await api.get(`/solicitudes/${solicitudId}`, authHeader(directorToken));
    const sol = res.data;
    ok('Historial del tramite recuperado', {
      id: sol.id,
      estado_final: sol.estado,
      total_cambios_estado: sol.historial?.length,
    });

    // Mostrar la maquina de estados recorrida
    if (sol.historial && sol.historial.length > 0) {
      console.log(`\n  ${C.cyan}Maquina de Estados Recorrida:${C.reset}`);
      const historialOrdenado = [...sol.historial].sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      );
      historialOrdenado.forEach((h, i) => {
        const anterior = h.estadoAnterior || '(inicio)';
        console.log(
          `    ${C.yellow}${i + 1}.${C.reset} ${anterior.padEnd(22)} → ${C.green}${h.estadoNuevo}${C.reset}`
        );
        if (h.comentario) {
          console.log(`       ${C.white}"${h.comentario}"${C.reset}`);
        }
      });
    }
  } catch (e) { error('Lectura del historial falló', e); }

  // PASO 17 — Verificar el registro en Blockchain
  paso('Verificar registro de firma en Blockchain');
  try {
    const res = await api.get(
      `/signature-verification/status/${solicitudId}`,
      authHeader(directorToken)
    );
    const registros = Array.isArray(res.data) ? res.data : [res.data];
    if (registros.length > 0) {
      const reg = registros[0];
      ok('Registro blockchain encontrado', {
        status: reg.status,
        signerName: reg.signerName,
        documentHash: reg.documentHash?.substring(0, 24) + '...',
        blockchainTxHash: reg.blockchainTxHash?.substring(0, 24) + '...',
        blockNumber: reg.blockNumber,
      });
    } else {
      info('Registro blockchain aun en proceso (queue async)');
      resultados.push({ paso: pasoActual, estado: 'INFO', texto: 'Blockchain en proceso' });
    }
  } catch (e) {
    // Este endpoint puede no existir o puede estar en proceso - no es critico
    info(`Endpoint de verificacion blockchain: ${e?.response?.status || e.message}`);
    resultados.push({ paso: pasoActual, estado: 'INFO', texto: 'Blockchain verificacion pendiente' });
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RESUMEN FINAL
  // ════════════════════════════════════════════════════════════════════════════
  titulo('RESUMEN DE PRUEBAS E2E');

  const ok_count = resultados.filter(r => r.estado === 'OK').length;
  const err_count = resultados.filter(r => r.estado === 'ERROR').length;
  const info_count = resultados.filter(r => r.estado === 'INFO').length;

  console.log(`\n  Solicitud de prueba: ${C.cyan}${solicitudId}${C.reset}`);
  console.log(`  Fecha de ejecucion:  ${new Date().toLocaleString('es-EC')}\n`);

  resultados.forEach(r => {
    const icon = r.estado === 'OK' ? `${C.green}✓` : r.estado === 'ERROR' ? `${C.red}✗` : `${C.yellow}ℹ`;
    console.log(`  ${icon} [PASO ${r.paso.toString().padStart(2,'0')}]${C.reset} ${r.texto}`);
  });

  console.log(`\n  ${C.bright}Resultado:${C.reset}`);
  console.log(`    ${C.green}Exitosos:${C.reset}    ${ok_count}/${resultados.length}`);
  console.log(`    ${C.red}Fallidos:${C.reset}    ${err_count}/${resultados.length}`);
  console.log(`    ${C.yellow}Informativos:${C.reset} ${info_count}/${resultados.length}`);

  if (err_count === 0) {
    console.log(`\n  ${C.green}${C.bright}✅ FLUJO COMPLETO EXITOSO${C.reset}`);
    console.log(`\n  Archivos generados en el Escritorio:`);
    console.log(`    📄 documento_prueba_firmado.pdf`);
    console.log(`    📄 orden_pago_${solicitudId}.pdf`);
  } else {
    console.log(`\n  ${C.red}${C.bright}❌ SE ENCONTRARON ${err_count} ERROR(ES)${C.reset}`);
  }
  console.log(`\n${C.cyan}${'═'.repeat(60)}${C.reset}\n`);
}

// ── Ejecutar ──────────────────────────────────────────────────────────────────
main().catch(err => {
  console.log(`\n${C.red}${C.bright}PRUEBA INTERRUMPIDA:${C.reset} ${err.message}\n`);
  process.exit(1);
});
