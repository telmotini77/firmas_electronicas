/* eslint-disable */
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';

@Processor('storage-queue', {
  concurrency: 1, // To avoid nonce collisions if interacting with a single wallet
})
export class StorageProcessor extends WorkerHost {
  private readonly logger = new Logger(StorageProcessor.name);

  async process(job: Job<any, any, string>): Promise<any> {
    this.logger.log(
      `Processing job ${job.id} of type ${job.name} with data`,
      job.data,
    );

    switch (job.name) {
      case 'store-hash':
        return this.handleStoreHash(job.data);
      default:
        this.logger.warn(`Unknown job name: ${job.name}`);
    }
  }

  private async handleStoreHash(data: { hash: string; userId: string }) {
    this.logger.log(`Simulating blockchain storage for hash: ${data.hash}`);

    // Simulating a delay for blockchain transaction
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Simulating success/failure
    const isSuccess = Math.random() > 0.1; // 90% success rate for simulation

    if (!isSuccess) {
      throw new Error('Simulated network error, triggering retry...');
    }

    this.logger.log(`Hash ${data.hash} successfully stored on the blockchain.`);
    return {
      status: 'success',
      txHash: '0x' + Math.random().toString(16).slice(2),
    };
  }
}
