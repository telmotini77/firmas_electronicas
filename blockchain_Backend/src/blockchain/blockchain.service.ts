import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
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

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);

  /** Dirección mock del Smart Contract desplegado. */
  private readonly contractAddress =
    '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18';

  /**
   * registerHash — Registra un hash en el Smart Contract.
   *
   * @param processHash - Hash compuesto SHA-256 (quién + qué + para qué).
   * @param tramiteId   - Identificador único del trámite.
   *
   * En producción, este método:
   * 1. Crea una transacción firmada con la wallet del GAD.
   * 2. La envía al nodo RPC de la blockchain (ethers.js).
   * 3. Espera confirmación (1 bloque).
   * 4. Retorna el receipt de la transacción.
   *
   * Ejemplo producción con ethers.js:
   * ```ts
   * const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
   * const wallet = new ethers.Wallet(process.env.GAD_WALLET_PRIVATE_KEY, provider);
   * const contract = new ethers.Contract(this.contractAddress, ABI, wallet);
   * const tx = await contract.registerDocument(tramiteId, processHash);
   * const receipt = await tx.wait(1);
   * ```
   */
  async registerHash(
    processHash: string,
    tramiteId: string,
  ): Promise<BlockchainRegistrationResult> {
    this.logger.log(
      `Registrando hash en blockchain — Trámite: ${tramiteId}, ` +
        `Hash: ${processHash.substring(0, 16)}...`,
    );

    try {
      // Simular latencia de blockchain (1–3 segundos)
      // En Ethereum mainnet: 12–15s | Polygon: 2–5s | Testnets: 1–3s
      await this.simulateBlockchainLatency();

      const mockTxHash = this.generateMockTxHash(tramiteId, processHash);

      const result: BlockchainRegistrationResult = {
        transactionHash: mockTxHash,
        blockNumber: Math.floor(Math.random() * 1_000_000) + 18_000_000,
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
      if (error instanceof BlockchainSubmissionException) {
        throw error;
      }
      throw new BlockchainSubmissionException(
        error instanceof Error ? error.message : 'Error desconocido',
        tramiteId,
        processHash,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Genera un hash de transacción mock que simula un txHash real de Ethereum.
   * Formato: 0x + 64 caracteres hexadecimales.
   */
  private generateMockTxHash(tramiteId: string, processHash: string): string {
    const hash = createHash('sha256')
      .update(`${tramiteId}:${processHash}:${Date.now()}`)
      .digest('hex');
    return `0x${hash}`;
  }

  private simulateBlockchainLatency(): Promise<void> {
    const delay = Math.floor(Math.random() * 2000) + 1000;
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}
