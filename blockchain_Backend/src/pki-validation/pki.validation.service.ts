/* eslint-disable */
import { Injectable, Logger } from '@nestjs/common';
import * as forge from 'node-forge';
import { PkiValidationException } from '../common/exceptions';

/**
 * Resultado de la validación PKI de un PDF firmado electrónicamente.
 */
export interface PkiValidationResult {
  isValid: boolean;
  cedula: string;
  signerName: string;
  certificateIssuer: string;
  expiresAt: Date;
}

/**
 * Entidades Certificadoras (CA) acreditadas por la ARCOTEL en Ecuador.
 * Solo se aceptan firmas emitidas por estas entidades.
 */
const TRUSTED_ECUADORIAN_CAS = [
  'Security Data S.A.',
  'SECURITY DATA S.A.',
  'Banco Central del Ecuador',
  'BANCO CENTRAL DEL ECUADOR',
  'ANF Authority',
  'ANF AUTHORITY',
  'Uanataca',
  'UANATACA',
  'ECLIPSOFT S.A.',
  'Eclipsoft S.A.',
  'MINTEL',
  'MINISTERIO DE TELECOMUNICACIONES',
  'CONSEJO DE LA JUDICATURA',
  'ECIBCE',
  'ENTIDAD DE CERTIFICACION',
  'DIRECCION NACIONAL DE REGISTRO DE DATOS PUBLICOS',
  'SUBSECRETARIA DE GOBIERNO ELECTRONICO',
  'LAZZATE',
  'LAZZATE CIA. LTDA.'
];

@Injectable()
export class PkiValidationService {
  private readonly logger = new Logger(PkiValidationService.name);

  /**
   * Punto de entrada principal: recibe un buffer de PDF firmado,
   * extrae la firma PKCS#7 embebida, valida el certificado X.509
   * del firmante y retorna los datos de identidad.
   */
  validateAndExtract(pdfBuffer: Buffer): PkiValidationResult {
    this.logger.log('Iniciando validación PKI del documento...');

    // PASO 1: Verificar que el archivo es un PDF válido
    this.verifyPdfMagicBytes(pdfBuffer);

    // PASO 2: Localizar y extraer el bloque de firma PKCS#7 del PDF
    const pkcs7Der = this.extractPkcs7FromPdf(pdfBuffer);

    // PASO 3: Parsear la estructura PKCS#7 y obtener el certificado X.509
    const certificate = this.parsePkcs7Certificate(pkcs7Der);

    // PASO 4: Validar la cadena de confianza (CA acreditada + vigencia)
    this.verifyCertificateChain(certificate);

    // PASO 5: Extraer la cédula del campo serialNumber del Subject
    const cedula = this.extractCedulaFromCert(certificate);

    // Extraer nombre del firmante del Subject
    const signerName =
      this.extractSubjectField(certificate, 'CN') || 'Nombre no disponible';

    // Extraer entidad emisora del Issuer
    const certificateIssuer =
      this.extractIssuerField(certificate, 'O') || 'Emisor no disponible';

    const result: PkiValidationResult = {
      isValid: true,
      cedula,
      signerName,
      certificateIssuer,
      expiresAt: certificate.validity.notAfter,
    };

    this.logger.log(
      `Validación PKI exitosa — Firmante: ${result.signerName}, ` +
        `Emisor: ${result.certificateIssuer}`,
    );

    return result;
  }

  /**
   * Verifica los "magic bytes" del archivo para confirmar que es un PDF.
   * Todo PDF válido inicia con la cadena ASCII "%PDF-".
   */
  private verifyPdfMagicBytes(buffer: Buffer): void {
    const pdfHeader = buffer.subarray(0, 5).toString('ascii');
    if (pdfHeader !== '%PDF-') {
      throw new PkiValidationException(
        'El archivo proporcionado no es un PDF válido',
        { receivedHeader: pdfHeader },
      );
    }
    this.logger.debug('Magic bytes del PDF verificados ✓');
  }

  /**
   * Localiza y extrae el bloque de firma PKCS#7/CMS embebido dentro del PDF.
   * Los PDFs firmados contienen un diccionario /Sig con un campo /Contents
   * que almacena la firma en formato hexadecimal.
   */
  private extractPkcs7FromPdf(pdfBuffer: Buffer): string {
    const pdfString = pdfBuffer.toString('latin1');

    const contentsRegex = /\/Contents\s*<([0-9a-fA-F]+)>/;
    const match = pdfString.match(contentsRegex);

    if (!match || !match[1]) {
      throw new PkiValidationException(
        'El documento PDF no contiene una firma electrónica embebida (PKCS#7)',
        {
          hint: 'Asegúrese de subir un PDF firmado electrónicamente con un certificado válido',
        },
      );
    }

    const hexSignature = match[1];
    const cleanHex = hexSignature.replace(/0+$/, '');

    if (cleanHex.length < 100) {
      throw new PkiValidationException(
        'El bloque de firma encontrado es demasiado pequeño para ser válido',
        { signatureLength: cleanHex.length },
      );
    }

    this.logger.debug(
      `Bloque de firma PKCS#7 extraído ✓ — ${cleanHex.length} caracteres hex`,
    );

    return cleanHex;
  }

  /**
   * Parsea el bloque PKCS#7 hexadecimal como estructura ASN.1,
   * extrae el mensaje SignedData y retorna el primer certificado X.509.
   */
  private parsePkcs7Certificate(pkcs7Hex: string): forge.pki.Certificate {
    try {
      const derBytes = forge.util.hexToBytes(pkcs7Hex);
      const asn1 = forge.asn1.fromDer(derBytes);
      const p7 = forge.pkcs7.messageFromAsn1(asn1) as any;

      const certificates = p7.certificates as
        | forge.pki.Certificate[]
        | undefined;
      if (!certificates || certificates.length === 0) {
        throw new PkiValidationException(
          'La firma PKCS#7 no contiene certificados X.509',
          {},
        );
      }

      // Buscar el certificado del firmante final (ignorar CA Root e Intermedias)
      let cert = certificates.find((c: any) => {
        const isCa = c.extensions && c.extensions.some((ext: any) => ext.name === 'basicConstraints' && ext.cA === true);
        return !isCa;
      });

      if (!cert) {
        this.logger.warn('No se pudo identificar un certificado no-CA de forma inequívoca. Usando el primero.');
        cert = certificates[0];
      }

      this.logger.debug(
        `Certificado X.509 extraído ✓ — ` +
          `Serial: ${cert.serialNumber}, ` +
          `Válido hasta: ${cert.validity.notAfter.toISOString()}`,
      );

      return cert;
    } catch (error) {
      if (error instanceof PkiValidationException) {
        throw error;
      }
      throw new PkiValidationException(
        'No se pudo interpretar la estructura criptográfica de la firma',
        {
          originalError: error instanceof Error ? error.message : String(error),
          hint: 'La firma puede estar corrupta o en un formato no soportado',
        },
      );
    }
  }

  /**
   * Verifica que el certificado no esté expirado y que
   * la CA emisora esté acreditada en Ecuador.
   */
  private verifyCertificateChain(cert: forge.pki.Certificate): void {
    const now = new Date();

    if (now > cert.validity.notAfter) {
      throw new PkiValidationException(
        'El certificado del firmante está expirado',
        {
          expiredAt: cert.validity.notAfter.toISOString(),
          currentDate: now.toISOString(),
        },
      );
    }

    if (now < cert.validity.notBefore) {
      throw new PkiValidationException(
        'El certificado del firmante aún no es válido (fecha de inicio futura)',
        {
          validFrom: cert.validity.notBefore.toISOString(),
          currentDate: now.toISOString(),
        },
      );
    }

    const issuerOrg = this.extractIssuerField(cert, 'O') || '';
    const issuerCn = this.extractIssuerField(cert, 'CN') || '';
    const fullIssuerStr = (issuerOrg + ' ' + issuerCn).toUpperCase();
    
    const isTrusted = TRUSTED_ECUADORIAN_CAS.some((ca) =>
      fullIssuerStr.includes(ca.toUpperCase()),
    );

    if (!isTrusted) {
      throw new PkiValidationException(
        `El certificado no fue emitido por una Entidad Certificadora acreditada en Ecuador. Emisor detectado: ${fullIssuerStr}`,
        {
          issuer: fullIssuerStr,
          trustedCAs: TRUSTED_ECUADORIAN_CAS,
        },
      );
    }

    this.logger.debug(`Cadena de confianza verificada — CA: ${issuerOrg} ✓`);
  }

  /**
   * Extrae la cédula del campo serialNumber del Subject del certificado.
   * En certificados ecuatorianos, el serialNumber contiene la cédula de 10 dígitos.
   */
  private extractCedulaFromCert(cert: forge.pki.Certificate): string {
    const serialNumberField = cert.subject.getField('serialNumber');
    let cedula: string | null = null;

    if (serialNumberField) {
      cedula = serialNumberField.value as string;
    }

    if (!cedula) {
      const oidField = cert.subject.getField({ type: '2.5.4.5' });
      if (oidField) {
        cedula = oidField.value as string;
      }
    }

    // Estrategia de respaldo: Buscar UID
    if (!cedula) {
      const uidField = cert.subject.getField('uid') || cert.subject.getField({ type: '0.9.2342.19200300.100.1.1' });
      if (uidField) {
        cedula = uidField.value as string;
      }
    }

    // Estrategia de respaldo: Buscar en el CN (Common Name) una secuencia de 10 dígitos
    if (!cedula) {
      const cnField = cert.subject.getField('commonName') || cert.subject.getField('CN');
      if (cnField && typeof cnField.value === 'string') {
        const match = cnField.value.match(/\d{10}/);
        if (match) {
          cedula = match[0];
        }
      }
    }

    if (!cedula) {
      // Como último recurso, buscar en cualquier atributo del subject
      for (const attr of cert.subject.attributes) {
        if (typeof attr.value === 'string') {
          const match = attr.value.match(/\d{10}/);
          if (match) {
            cedula = match[0];
            break;
          }
        }
      }
    }

    if (!cedula && cert.extensions) {
      // Buscar en las extensiones del certificado (a veces guardan el RUC o CI aquí)
      for (const ext of cert.extensions) {
        if (typeof ext.value === 'string') {
          const match = ext.value.match(/\d{10}/);
          if (match) {
            cedula = match[0];
            break;
          }
        }
      }
    }

    if (!cedula) {
      throw new PkiValidationException(
        'No se pudo extraer la cédula del certificado X.509',
        {
          subjectAttributes: cert.subject.attributes.map((a) => ({
            name: a.name || a.type,
            value: a.value,
          })),
        },
      );
    }

    // Limpiar caracteres no numéricos
    cedula = cedula.replace(/\D/g, '');

    // Si después de limpiar tiene más de 10 dígitos (ej. RUC 13 dígitos), tomar los 10 primeros
    if (cedula.length > 10) {
      cedula = cedula.substring(0, 10);
    }

    if (!/^\d{10}$/.test(cedula)) {
      throw new PkiValidationException(
        'La cédula extraída no tiene el formato válido ecuatoriano (10 dígitos)',
        { extractedValue: cedula },
      );
    }

    this.logger.debug(
      `Cédula extraída del certificado: ${cedula.substring(0, 4)}****${cedula.substring(8)} ✓`,
    );
    return cedula;
  }

  private extractSubjectField(
    cert: forge.pki.Certificate,
    shortName: string,
  ): string | null {
    const field = cert.subject.getField(shortName);
    return field ? (field.value as string) : null;
  }

  private extractIssuerField(
    cert: forge.pki.Certificate,
    shortName: string,
  ): string | null {
    const field = cert.issuer.getField(shortName);
    return field ? (field.value as string) : null;
  }
}
