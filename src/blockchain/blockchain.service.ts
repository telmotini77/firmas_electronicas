import { Injectable, Logger } from '@nestjs/common';
import { BlockchainSubmissionException } from '../common/exceptions';

/**
 * Resultado de registrar un hash en el Smart Contract.
 */
export interface BlockchainRegistrationResult {
  /** Hash de la transacción en la blockchain. */
  transactionHash: string;
  /** Número del bloque donde se incluyó la transacción. */
  blockNumber: number;
  /** Dirección del Smart Contract. */
  contractAddress: string;
  /** Timestamp del bloque. */
  blockTimestamp: Date;
}

/**
 * BlockchainService — Servicio de Interacción con Smart Contracts.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ HACE ESTE SERVICIO?                                        │
 * │                                                                    │
 * │  Envía el HASH (nunca el PDF ni datos personales) a un Smart      │
 * │  Contract desplegado en una red blockchain. El Smart Contract      │
 * │  almacena:                                                         │
 * │                                                                    │
 * │  mapping(string tramiteId => bytes32 pdfHash)                     │
 * │                                                                    │
 * │  Una vez registrado, este hash es INMUTABLE. Nadie puede           │
 * │  modificarlo ni borrarlo. Esto proporciona:                       │
 * │                                                                    │
 * │  1. PRUEBA DE EXISTENCIA: El documento existió en esta fecha.     │
 * │  2. PRUEBA DE INTEGRIDAD: Si recalculas el hash del PDF y         │
 * │     coincide con el de blockchain, el PDF no fue alterado.        │
 * │  3. NO REPUDIO: El registro queda vinculado al trámite.           │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿POR QUÉ ESTE SERVICIO NUNCA SE LLAMA DIRECTAMENTE?
 *
 * Las operaciones de blockchain son LENTAS (2-30 segundos en redes
 * reales). Si las ejecutáramos en el request HTTP, el usuario
 * esperaría demasiado y podríamos agotar el pool de conexiones.
 *
 * Por eso, este servicio SOLO se invoca desde el Worker de BullMQ
 * (BlockchainQueueProcessor), que corre en un contexto asíncrono.
 *
 * IMPLEMENTACIÓN ACTUAL: MOCK
 *
 * En producción con ethers.js real:
 *   const provider = new ethers.JsonRpcProvider(RPC_URL);
 *   const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
 *   const contract = new ethers.Contract(ADDRESS, ABI, wallet);
 *   const tx = await contract.registerDocument(tramiteId, hash);
 *   const receipt = await tx.wait();
 */
@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);

  /** Dirección mock del Smart Contract desplegado. */
  private readonly contractAddress = '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18';

  /**
   * registerHash — Registra un hash en el Smart Contract.
   *
   * @param pdfHash - Hash SHA-256 del PDF (64 chars hex).
   * @param tramiteId - Identificador único del trámite.
   * @returns Resultado con el txHash y datos del bloque.
   * @throws BlockchainSubmissionException si falla el envío.
   *
   * En producción, este método:
   * 1. Crea una transacción firmada con la wallet del GAD.
   * 2. La envía al nodo RPC de la blockchain.
   * 3. Espera la confirmación (1-2 bloques).
   * 4. Retorna el receipt de la transacción.
   *
   * TIMEOUT: 30 segundos máximo. Si la red está congestionada
   * y no confirma en ese tiempo, se lanza excepción y BullMQ
   * reintenta según su configuración.
   */
  async registerHash(
    pdfHash: string,
    tramiteId: string,
  ): Promise<BlockchainRegistrationResult> {
    this.logger.log(
      `Registrando hash en blockchain — Trámite: ${tramiteId}, ` +
      `Hash: ${pdfHash.substring(0, 16)}...`,
    );

    try {
      // ────────────────────────────────────────────────────────
      // MOCK: Simulamos la interacción con ethers.js.
      //
      // En producción, aquí iría:
      //
      // const provider = new ethers.JsonRpcProvider(
      //   this.configService.get('BLOCKCHAIN_RPC_URL'),
      // );
      //
      // const wallet = new ethers.Wallet(
      //   this.configService.get('GAD_WALLET_PRIVATE_KEY'),
      //   provider,
      // );
      //
      // const contract = new ethers.Contract(
      //   this.contractAddress,
      //   DocumentRegistryABI,
      //   wallet,
      // );
      //
      // // Esto es la llamada real al Smart Contract:
      // const tx = await contract.registerDocument(tramiteId, pdfHash);
      //
      // // Esperamos confirmación (1 bloque):
      // const receipt = await tx.wait(1);
      // ────────────────────────────────────────────────────────

      // Simular latencia de blockchain (1-3 segundos)
      await this.simulateBlockchainLatency();

      // Generar un txHash mock que se parece a uno real
      const mockTxHash = this.generateMockTxHash(tramiteId, pdfHash);

      const result: BlockchainRegistrationResult = {
        transactionHash: mockTxHash,
        blockNumber: Math.floor(Math.random() * 1000000) + 18000000,
        contractAddress: this.contractAddress,
        blockTimestamp: new Date(),
      };

      this.logger.log(
        `✓ Hash registrado en blockchain — ` +
        `txHash: ${result.transactionHash.substring(0, 18)}..., ` +
        `Bloque: #${result.blockNumber}`,
      );

      return result;
    } catch (error) {
      // Si el error ya es nuestro, lo re-lanzamos tal cual
      if (error instanceof BlockchainSubmissionException) {
        throw error;
      }

      // Si es un error inesperado (ej: de ethers.js), lo envolvemos
      // en nuestra excepción custom para mantener consistencia.
      throw new BlockchainSubmissionException(
        error instanceof Error ? error.message : 'Error desconocido',
        tramiteId,
        pdfHash,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Genera un hash de transacción mock que simula un txHash real de Ethereum.
   * Formato: 0x + 64 caracteres hexadecimales.
   */
  private generateMockTxHash(tramiteId: string, pdfHash: string): string {
    const { createHash } = require('crypto');
    const hash = createHash('sha256')
      .update(`${tramiteId}:${pdfHash}:${Date.now()}`)
      .digest('hex');
    return `0x${hash}`;
  }

  /**
   * Simula la latencia de una transacción blockchain.
   * En Ethereum mainnet: 12-15 segundos (1 bloque).
   * En Polygon/BSC: 2-5 segundos.
   * En testnets: 1-3 segundos.
   */
  private simulateBlockchainLatency(): Promise<void> {
    const delay = Math.floor(Math.random() * 2000) + 1000; // 1-3s
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}
