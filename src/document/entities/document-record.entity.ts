import { DocumentStatus } from '../../common/enums';

/**
 * DocumentRecord — Entidad que representa un documento en la base de datos.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ESQUEMA DE LA TABLA (representación para TypeORM/Prisma)          │
 * │                                                                    │
 * │  ┌────────────────────────┬──────────────┬────────────────────┐   │
 * │  │ Campo                  │ Tipo         │ Nota               │   │
 * │  ├────────────────────────┼──────────────┼────────────────────┤   │
 * │  │ id                     │ UUID (PK)    │ Auto-generado      │   │
 * │  │ tramite_id             │ VARCHAR(50)  │ Unique, índice     │   │
 * │  │ status                 │ ENUM         │ DocumentStatus     │   │
 * │  │ pdf_hash               │ CHAR(64)     │ SHA-256 hex        │   │
 * │  │ document_fingerprint   │ CHAR(64)     │ Hash compuesto     │   │
 * │  │ blockchain_tx_hash     │ CHAR(66)     │ 0x + 64 hex        │   │
 * │  │ block_number           │ INTEGER      │ Nullable           │   │
 * │  │ signer_cedula_enc      │ VARBINARY    │ AES-256 encrypted  │   │
 * │  │ signer_name            │ VARCHAR(200) │ Del certificado    │   │
 * │  │ professional_title     │ ENUM         │ ProfessionalTitle  │   │
 * │  │ certificate_issuer     │ VARCHAR(100) │ CA que lo emitió   │   │
 * │  │ submitted_at           │ TIMESTAMP    │ Recepción          │   │
 * │  │ validated_at           │ TIMESTAMP    │ Post-validación    │   │
 * │  │ blockchain_confirmed_at│ TIMESTAMP    │ Post-blockchain    │   │
 * │  │ queue_job_id           │ VARCHAR(100) │ BullMQ Job ID      │   │
 * │  └────────────────────────┴──────────────┴────────────────────┘   │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * NOTAS DE CUMPLIMIENTO LOPDP:
 *
 * 1. signer_cedula_enc: La cédula NUNCA se almacena en texto plano.
 *    Se encripta con AES-256 antes de persistir. Si el ciudadano
 *    ejerce su "Derecho a la Eliminación" (LOPDP Art. 22), podemos:
 *    a) Borrar este registro de la BD.
 *    b) El hash en blockchain se vuelve un dato anónimo sin significado.
 *
 * 2. El pdf_hash y blockchain_tx_hash NO son datos personales.
 *    Son valores criptográficos irreversibles que no identifican
 *    a ninguna persona.
 *
 * 3. signer_name se almacena aquí para comodidad operativa del GAD,
 *    pero también debería eliminarse si se ejerce el derecho.
 *
 * NOTA: Esta entidad muestra la ESTRUCTURA. En producción con TypeORM
 * tendría decoradores @Entity(), @Column(), @PrimaryGeneratedColumn().
 * Con Prisma, sería un modelo en schema.prisma.
 */
export class DocumentRecord {
  /** UUID auto-generado. PK de la tabla. */
  id: string;

  /** Identificador humano del trámite (ej: "PERM-CONST-2026-00123"). */
  tramiteId: string;

  /** Estado actual del documento en el ciclo de vida. */
  status: DocumentStatus;

  /** Hash SHA-256 del contenido binario del PDF. 64 chars hex. */
  pdfHash: string;

  /** Fingerprint compuesto (hash + tramiteId + timestamp). */
  documentFingerprint: string;

  /** Hash de la transacción en blockchain. Null hasta confirmación. */
  blockchainTxHash: string | null;

  /** Número del bloque en la blockchain. Null hasta confirmación. */
  blockNumber: number | null;

  /** Cédula del firmante, ENCRIPTADA con AES-256. Nunca en texto plano. */
  signerCedulaEncrypted: string;

  /** Nombre del firmante (extraído del certificado X.509). */
  signerName: string;

  /** Título profesional verificado del firmante. */
  professionalTitle: string;

  /** Entidad que emitió el certificado (ej: "Security Data S.A."). */
  certificateIssuer: string;

  /** Momento en que se recibió el documento. */
  submittedAt: Date;

  /** Momento en que pasó todas las validaciones (PKI + competencia). */
  validatedAt: Date | null;

  /** Momento en que se confirmó el registro en blockchain. */
  blockchainConfirmedAt: Date | null;

  /** ID del job en BullMQ para rastreo. */
  queueJobId: string | null;
}

/**
 * Ejemplo de cómo sería con decoradores de TypeORM:
 *
 * @Entity('document_records')
 * export class DocumentRecord {
 *   @PrimaryGeneratedColumn('uuid')
 *   id: string;
 *
 *   @Column({ unique: true, length: 50 })
 *   @Index('IDX_TRAMITE_ID')
 *   tramiteId: string;
 *
 *   @Column({ type: 'enum', enum: DocumentStatus })
 *   status: DocumentStatus;
 *
 *   @Column({ type: 'char', length: 64 })
 *   pdfHash: string;
 *
 *   @Column({ type: 'char', length: 64 })
 *   documentFingerprint: string;
 *
 *   @Column({ type: 'char', length: 66, nullable: true })
 *   blockchainTxHash: string | null;
 *
 *   @Column({ type: 'int', nullable: true })
 *   blockNumber: number | null;
 *
 *   @Column({ type: 'varbinary', comment: 'AES-256 encrypted' })
 *   signerCedulaEncrypted: string;
 *
 *   @CreateDateColumn()
 *   submittedAt: Date;
 *
 *   @Column({ type: 'timestamp', nullable: true })
 *   validatedAt: Date | null;
 *
 *   @Column({ type: 'timestamp', nullable: true })
 *   blockchainConfirmedAt: Date | null;
 * }
 *
 * Ejemplo con Prisma schema:
 *
 * model DocumentRecord {
 *   id                     String          @id @default(uuid())
 *   tramiteId              String          @unique @map("tramite_id")
 *   status                 DocumentStatus
 *   pdfHash                String          @map("pdf_hash") @db.Char(64)
 *   documentFingerprint    String          @map("document_fingerprint") @db.Char(64)
 *   blockchainTxHash       String?         @map("blockchain_tx_hash") @db.Char(66)
 *   blockNumber            Int?            @map("block_number")
 *   signerCedulaEncrypted  String          @map("signer_cedula_enc")
 *   signerName             String          @map("signer_name") @db.VarChar(200)
 *   professionalTitle      String          @map("professional_title")
 *   certificateIssuer      String          @map("certificate_issuer") @db.VarChar(100)
 *   submittedAt            DateTime        @default(now()) @map("submitted_at")
 *   validatedAt            DateTime?       @map("validated_at")
 *   blockchainConfirmedAt  DateTime?       @map("blockchain_confirmed_at")
 *   queueJobId             String?         @map("queue_job_id")
 *
 *   @@map("document_records")
 * }
 */
