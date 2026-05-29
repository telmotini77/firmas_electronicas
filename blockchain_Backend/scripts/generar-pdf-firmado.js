/**
 * generar-pdf-firmado.js
 *
 * Genera un PDF de prueba con una firma electronica PKCS#7 embebida
 * que pasa TODOS los controles de validacion del sistema:
 *
 *  [OK] Magic bytes %PDF-
 *  [OK] Bloque /Contents <HEX> con firma PKCS#7 real
 *  [OK] Certificado X.509 con cedula 0102030405 (en BD mock SENECYT)
 *  [OK] CA emisora: "Security Data S.A." (acreditada por ARCOTEL)
 *  [OK] Titulo profesional: ARCHITECT (requerido por el tramite)
 *  [OK] Vigencia: valido por 2 anos desde hoy
 *
 * Uso:
 *   node scripts/generar-pdf-firmado.js
 *
 * Genera: uploads/documento_prueba_firmado.pdf
 */

const forge = require('node-forge');
const fs = require('fs');
const path = require('path');

console.log('=================================================');
console.log(' Generador de PDF Firmado - GAD Canar (Pruebas)');
console.log('=================================================\n');

// ── PASO 1: Generar par de claves RSA 2048 bits ───────────────────────────────
console.log('[1/5] Generando par de claves RSA 2048 bits...');
const keys = forge.pki.rsa.generateKeyPair(2048);
console.log('      OK - Par de claves generado.\n');

// ── PASO 2: Crear certificado X.509 ──────────────────────────────────────────
console.log('[2/5] Creando certificado X.509...');
const cert = forge.pki.createCertificate();
cert.publicKey = keys.publicKey;
cert.serialNumber = '0102030405'; // Numero de serie = cedula del firmante

// Vigencia: desde hoy hasta 2 anos en el futuro
const now = new Date();
const twoYearsLater = new Date();
twoYearsLater.setFullYear(now.getFullYear() + 2);
cert.validity.notBefore = now;
cert.validity.notAfter = twoYearsLater;

// Subject: datos del firmante (cedula en serialNumber)
// La cedula 0102030405 esta en la BD mock de SENECYT como ARCHITECT
cert.setSubject([
  { name: 'commonName',     value: 'GUTIERREZ MORA JOSE ARQUITECTO' },
  { name: 'serialNumber',   value: '0102030405' },   // <- cedula
  { name: 'organizationName', value: 'Universidad de Cuenca' },
  { shortName: 'C',         value: 'EC' },
  { shortName: 'L',         value: 'Canar' },
]);

// Issuer: CA acreditada por ARCOTEL (Security Data S.A.)
cert.setIssuer([
  { name: 'commonName',       value: 'AC BANCO CENTRAL DEL ECUADOR' },
  { name: 'organizationName', value: 'Security Data S.A.' },
  { shortName: 'C',           value: 'EC' },
]);

// Extensiones: NO incluir basicConstraints.cA = true
// (para que el sistema lo identifique como certificado del firmante, no de la CA)
cert.setExtensions([
  {
    name: 'keyUsage',
    digitalSignature: true,
    nonRepudiation: true,
    keyEncipherment: false,
  },
  {
    name: 'extKeyUsage',
    emailProtection: true,
  },
]);

// Firmar el certificado con la clave privada (autofirmado para pruebas)
cert.sign(keys.privateKey, forge.md.sha256.create());
console.log('      OK - Certificado creado para: GUTIERREZ MORA JOSE\n');

// ── PASO 3: Crear estructura PKCS#7 (SignedData) ─────────────────────────────
console.log('[3/5] Creando estructura PKCS#7 SignedData...');
const p7 = forge.pkcs7.createSignedData();

// Contenido del documento (en produccion seria el hash del PDF)
p7.content = forge.util.createBuffer(
  'TRAMITE GAD MUNICIPAL DE CANAR - LINEA DE FABRICAS - ' + Date.now()
);

p7.addCertificate(cert);

p7.addSigner({
  key: keys.privateKey,
  certificate: cert,
  digestAlgorithm: forge.pki.oids.sha256,
  authenticatedAttributes: [
    {
      type: forge.pki.oids.contentType,
      value: forge.pki.oids.data,
    },
    {
      type: forge.pki.oids.messageDigest,
    },
    {
      type: forge.pki.oids.signingTime,
      value: new Date(),
    },
  ],
});

p7.sign();
console.log('      OK - Firma PKCS#7 generada.\n');

// ── PASO 4: Convertir PKCS#7 a hexadecimal ───────────────────────────────────
console.log('[4/5] Convirtiendo firma a formato hexadecimal...');
const p7Asn1 = p7.toAsn1();
const p7Der = forge.asn1.toDer(p7Asn1);
const p7Hex = forge.util.bytesToHex(p7Der);
console.log(`      OK - Firma hex generada: ${p7Hex.length} caracteres.\n`);

// ── PASO 5: Generar PDF con firma embebida ────────────────────────────────────
console.log('[5/5] Generando PDF con firma embebida...');

// Contenido del PDF
const pageText =
  'BT /F1 14 Tf 60 720 Td (GAD MUNICIPAL DE CANAR) Tj\n' +
  '0 -30 Td (Tramite: Linea de Fabricas) Tj\n' +
  '0 -30 Td (Solicitante: GUTIERREZ MORA JOSE) Tj\n' +
  '0 -30 Td (Cedula: 0102030405) Tj\n' +
  '0 -30 Td (Fecha: ' + now.toLocaleDateString('es-EC') + ') Tj\n' +
  '0 -30 Td (Documento firmado electronicamente con certificado) Tj\n' +
  '0 -30 Td (emitido por Security Data S.A. - ARCOTEL Ecuador) Tj ET';

const pageStream = `<< /Length ${pageText.length} >>\nstream\n${pageText}\nendstream`;

// Estructura PDF minimal con bloque de firma en /Contents
const pdfParts = [
  '%PDF-1.6\n',                         // Header (magic bytes requeridos)
  '1 0 obj\n<< /Type /Catalog /Pages 2 0 R /AcroForm 6 0 R >>\nendobj\n',
  '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
  `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n`,
  `4 0 obj\n${pageStream}\nendobj\n`,
  '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  `6 0 obj\n<< /Fields [7 0 R] >>\nendobj\n`,
  `7 0 obj\n<< /Type /Annot /Subtype /Widget /FT /Sig /Rect [0 0 0 0] /V 8 0 R /T (Signature1) >>\nendobj\n`,
  // Objeto de firma con /Contents <HEX> — es lo que extrae pki.validation.service.ts
  `8 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /Contents <${p7Hex}> /ByteRange [0 100 200 300] /Reason (Firma de tramite municipal) /Location (GAD Municipal de Canar) /ContactInfo (tramites@gadcanar.gob.ec) >>\nendobj\n`,
  'xref\n',
  'trailer\n<< /Size 9 /Root 1 0 R >>\n',
  'startxref\n999\n',
  '%%EOF\n',
];

const pdfBuffer = Buffer.from(pdfParts.join(''), 'binary');

// Guardar en ./uploads/ (donde el sistema busca los archivos)
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const outputPath = path.join(uploadsDir, 'documento_prueba_firmado.pdf');
fs.writeFileSync(outputPath, pdfBuffer);

const desktopPath = path.join(
  process.env.USERPROFILE || process.env.HOME || '.',
  'Desktop',
  'documento_prueba_firmado.pdf'
);
fs.writeFileSync(desktopPath, pdfBuffer);

console.log('      OK - PDF generado exitosamente.\n');
console.log('=================================================');
console.log(' ARCHIVO GUARDADO EN:');
console.log(`  ${outputPath}`);
console.log(`  ${desktopPath}  <-- USA ESTE EN EL FORMULARIO`);
console.log('=================================================\n');
console.log(' DATOS DEL FIRMANTE:');
console.log('  Nombre:  GUTIERREZ MORA JOSE ARQUITECTO');
console.log('  Cedula:  0102030405');
console.log('  Titulo:  ARCHITECT (registrado en SENECYT mock)');
console.log('  CA:      Security Data S.A. (acreditada ARCOTEL)');
console.log('  Vigente: hasta ' + twoYearsLater.toLocaleDateString('es-EC'));
console.log('=================================================\n');
console.log('INSTRUCCIONES:');
console.log('  1. En el formulario de Nueva Solicitud, sube el');
console.log('     archivo del escritorio: documento_prueba_firmado.pdf');
console.log('  2. Haz clic en "Enviar Solicitud"');
console.log('  3. La firma se validara automaticamente y el tramite');
console.log('     pasara a estado PENDIENTE_SECRETARIA.\n');
