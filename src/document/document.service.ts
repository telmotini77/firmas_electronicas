import { Injectable, Logger } from '@nestjs/common';
import { PkiValidationService } from '../pki/pki-validation.service';
import { CompetencyValidationService } from '../competency/competency-validation.service';
import { HashingService } from '../hashing/hashing.service';
import { BlockchainQueueProducer } from '../blockchain/blockchain-queue.producer';
import { DocumentStatus, ProfessionalTitle } from '../common/enums';

/**
 * Resultado que el Service retorna al Controller.
 */
export interface DocumentProcessingResult {
  tramiteId: string;
  status: DocumentStatus;
  pdfHash: string;
  documentFingerprint: string;
  signerName: string;
  professionalTitle: string;
  certificateIssuer: string;
  queueJobId: string;
  message: string;
}

/**
 * DocumentValidationService — El Orquestador Central del Flujo.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  PATRÓN: ORCHESTRATOR / FACADE                                    │
 * │                                                                    │
 * │  Este servicio NO tiene lógica de negocio propia. Su trabajo es   │
 * │  COORDINAR la ejecución de otros servicios especializados en el   │
 * │  orden correcto, pasando datos entre ellos.                       │
 * │                                                                    │
 * │  Es como un director de orquesta: no toca ningún instrumento,    │
 * │  pero decide cuándo entra cada uno.                               │
 * │                                                                    │
 * │  Flujo completo que orquesta:                                     │
 * │                                                                    │
 * │  ┌────────────┐    ┌──────────────┐    ┌────────────┐             │
 * │  │   1. PKI   │───►│ 2. SENECYT   │───►│  3. Hash   │             │
 * │  │ Validación │    │ Competencia  │    │  SHA-256   │             │
 * │  │  de firma  │    │ profesional  │    │  del PDF   │             │
 * │  └────────────┘    └──────────────┘    └────────────┘             │
 * │                                              │                    │
 * │                                              ▼                    │
 * │  ┌────────────┐    ┌──────────────┐    ┌────────────┐             │
 * │  │ 6. Return  │◄───│  5. Persist  │◄───│ 4. Encolar │             │
 * │  │ 202 Accept │    │  en BD       │    │ en BullMQ  │             │
 * │  └────────────┘    └──────────────┘    └────────────┘             │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿POR QUÉ SEPARAR AUTENTICACIÓN Y AUTORIZACIÓN?
 *
 * Autenticación (PKI) = ¿QUIÉN eres?
 *   → "Eres Carlos García, cédula 0102030405"
 *
 * Autorización (SENECYT) = ¿PUEDES hacer esto?
 *   → "Sí, eres Arquitecto registrado, puedes avalar construcciones"
 *
 * Esta separación permite:
 * 1. Un firmante puede estar autenticado pero no autorizado.
 * 2. Los errores son más específicos (el usuario sabe qué falló).
 * 3. Se pueden agregar más capas de autorización sin tocar PKI.
 *
 * ¿POR QUÉ NO PONER ESTA LÓGICA EN EL CONTROLLER?
 *
 * Los Controllers solo deben:
 * 1. Recibir el request.
 * 2. Llamar al Service.
 * 3. Formatear y retornar la respuesta.
 *
 * Si pusiéramos la lógica aquí en el Controller:
 * - No se podría reutilizar (otro controller no podría llamarla).
 * - No se podría testear sin levantar un servidor HTTP.
 * - Violaría el principio de responsabilidad única (SRP).
 *
 * El Service es testeable con jest.mock() de cada dependencia.
 */
@Injectable()
export class DocumentValidationService {
  private readonly logger = new Logger(DocumentValidationService.name);

  /**
   * Constructor — Inyección de Dependencias (DI).
   *
   * NestJS inyecta automáticamente las instancias de estos servicios.
   * El orden de los parámetros NO importa; NestJS resuelve por TIPO.
   *
   * ¿Cómo sabe NestJS qué inyectar?
   * - Cada servicio está decorado con @Injectable().
   * - Cada servicio está registrado en el 'providers' de su módulo.
   * - Cada módulo exporta sus servicios con 'exports'.
   * - DocumentModule importa los módulos que necesita.
   *
   * Cadena de resolución:
   *   DocumentModule imports [PkiModule, CompetencyModule, ...]
   *     → PkiModule exports [PkiValidationService]
   *       → NestJS inyecta la instancia aquí.
   */
  constructor(
    private readonly pkiValidationService: PkiValidationService,
    private readonly competencyValidationService: CompetencyValidationService,
    private readonly hashingService: HashingService,
    private readonly blockchainQueueProducer: BlockchainQueueProducer,
  ) {}

  /**
   * processDocument — Punto de entrada para el flujo completo.
   *
   * @param pdfBuffer - Buffer binario del PDF firmado.
   * @param tramiteId - ID del trámite del GAD.
   * @param requiredTitle - Título profesional requerido.
   *
   * @returns DocumentProcessingResult con estado QUEUED_FOR_BLOCKCHAIN.
   *
   * @throws PkiValidationException (422) si la firma es inválida.
   * @throws CompetencyValidationException (403) si no tiene el título.
   * @throws Error (500) si falla algo inesperado.
   *
   * NOTA SOBRE TRANSACCIONALIDAD:
   * En producción, los pasos 4 y 5 (encolar + persistir) deberían
   * ejecutarse dentro de una transacción de BD. Si falla el encolado
   * después de persistir, se haría rollback. Esto evita registros
   * "huérfanos" en la BD que nunca se procesan.
   */
  async processDocument(
    pdfBuffer: Buffer,
    tramiteId: string,
    requiredTitle: ProfessionalTitle,
  ): Promise<DocumentProcessingResult> {
    this.logger.log(
      `══════════════════════════════════════════════\n` +
      `  Iniciando procesamiento de documento\n` +
      `  Trámite: ${tramiteId}\n` +
      `  Título requerido: ${requiredTitle}\n` +
      `  Tamaño PDF: ${(pdfBuffer.length / 1024).toFixed(1)} KB\n` +
      `══════════════════════════════════════════════`,
    );

    const processingStartTime = Date.now();

    // ================================================================
    // PASO 1: VALIDACIÓN PKI (Autenticación)
    // ================================================================
    // ¿Quién firmó este documento? ¿La firma es legítima?
    //
    // Si este paso falla, NO ejecutamos nada más. No tiene sentido
    // verificar el título profesional de alguien cuya identidad
    // no pudimos confirmar (fail fast).
    // ================================================================
    this.logger.log('─── PASO 1/4: Validación PKI ───');

    const pkiResult = await this.pkiValidationService.validateAndExtract(
      pdfBuffer,
    );

    this.logger.log(
      `PKI ✓ — Firmante: ${pkiResult.signerName}, ` +
      `Cédula: ${pkiResult.cedula.substring(0, 4)}****, ` +
      `CA: ${pkiResult.certificateIssuer}`,
    );

    // ================================================================
    // PASO 2: VALIDACIÓN DE COMPETENCIA (Autorización)
    // ================================================================
    // ¿El firmante tiene el título profesional requerido?
    //
    // Usamos la cédula extraída en el paso anterior para consultar
    // SENECYT. Esto es lo que conecta Autenticación con Autorización.
    //
    // Si este paso falla, el firmante es quien dice ser pero NO tiene
    // permiso para avalar este tipo de trámite.
    // ================================================================
    this.logger.log('─── PASO 2/4: Validación de Competencia (SENECYT) ───');

    const competencyResult =
      await this.competencyValidationService.validateProfessionalTitle(
        pkiResult.cedula,
        requiredTitle,
      );

    this.logger.log(
      `Competencia ✓ — Título: ${competencyResult.registeredTitle}, ` +
      `Registro: ${competencyResult.registrationNumber}, ` +
      `Institución: ${competencyResult.institutionName}`,
    );

    // ================================================================
    // PASO 3: HASHING SHA-256 (Anonimización para LOPDP)
    // ================================================================
    // Calculamos el hash del PDF. Este hash es lo ÚNICO que tocará
    // la blockchain. El PDF con datos personales se queda en nuestra BD.
    //
    // ¿Por qué aquí y no antes?
    // Porque no tiene sentido calcular el hash de un documento cuya
    // firma es inválida o cuyo firmante no tiene competencia.
    // Optimizamos evitando trabajo innecesario (fail fast).
    // ================================================================
    this.logger.log('─── PASO 3/4: Hashing SHA-256 ───');

    const pdfHash = this.hashingService.calculateSha256(pdfBuffer);
    const now = new Date();
    const fingerprint = this.hashingService.generateDocumentFingerprint(
      pdfHash,
      tramiteId,
      now,
    );

    this.logger.log(
      `Hash ✓ — SHA-256: ${pdfHash.substring(0, 16)}..., ` +
      `Fingerprint: ${fingerprint.substring(0, 16)}...`,
    );

    // ================================================================
    // PASO 4: ENCOLADO EN BULLMQ (Procesamiento Asíncrono)
    // ================================================================
    // Aquí está el PUNTO CRÍTICO de la arquitectura.
    //
    // En lugar de llamar a blockchain.registerHash() directamente
    // (que tomaría 1-30 segundos y bloquearía el request HTTP),
    // simplemente ENCOLAMOS el trabajo en Redis.
    //
    // El endpoint retorna 202 Accepted inmediatamente.
    // El Worker de BullMQ procesará el job en segundo plano.
    //
    // Analogía: En lugar de esperar en la fila del banco,
    // tomas un turno y te sientas. Te llaman cuando es tu turno.
    // ================================================================
    this.logger.log('─── PASO 4/4: Encolando en BullMQ ───');

    const queueJobId = await this.blockchainQueueProducer.enqueueHashRegistration(
      tramiteId,
      pdfHash,
    );

    // ================================================================
    // PASO 5: PERSISTENCIA (simulada)
    // ================================================================
    // En producción con TypeORM/Prisma:
    //
    // const record = this.documentRepository.create({
    //   tramiteId,
    //   status: DocumentStatus.QUEUED_FOR_BLOCKCHAIN,
    //   pdfHash,
    //   documentFingerprint: fingerprint,
    //   signerCedulaEncrypted: await this.encryptionService.encrypt(pkiResult.cedula),
    //   signerName: pkiResult.signerName,
    //   professionalTitle: competencyResult.registeredTitle,
    //   certificateIssuer: pkiResult.certificateIssuer,
    //   submittedAt: now,
    //   validatedAt: now,
    //   queueJobId,
    // });
    // await this.documentRepository.save(record);
    // ================================================================

    const totalTimeMs = Date.now() - processingStartTime;

    this.logger.log(
      `✅ Documento procesado y encolado exitosamente\n` +
      `   Trámite: ${tramiteId}\n` +
      `   Job ID: ${queueJobId}\n` +
      `   Tiempo total: ${totalTimeMs}ms\n` +
      `   Estado: QUEUED_FOR_BLOCKCHAIN`,
    );

    return {
      tramiteId,
      status: DocumentStatus.QUEUED_FOR_BLOCKCHAIN,
      pdfHash,
      documentFingerprint: fingerprint,
      signerName: pkiResult.signerName,
      professionalTitle: competencyResult.registeredTitle!,
      certificateIssuer: pkiResult.certificateIssuer,
      queueJobId,
      message:
        'Documento validado exitosamente. El registro en blockchain ' +
        'está en proceso. Consulte el estado con el ID del trámite.',
    };
  }
}
