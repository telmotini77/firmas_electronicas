/* eslint-disable */
import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(@InjectQueue('storage-queue') private storageQueue: Queue) {}

  async storeHash(hash: string, userId: string) {
    this.logger.log(`Adding hash to queue: ${hash} for user: ${userId}`);

    const job = await this.storageQueue.add(
      'store-hash',
      {
        hash,
        userId,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
      },
    );

    return {
      message: 'Hash storage task queued successfully',
      jobId: job.id,
    };
  }

  async getJobStatus(jobId: string) {
    this.logger.log(`Fetching job status for ID: ${jobId}`);
    const job = await this.storageQueue.getJob(jobId);

    if (!job) {
      return {
        status: 'not_found',
        message: `Job with ID ${jobId} was not found in the queue.`,
      };
    }

    const state = await job.getState();
    const result = job.returnvalue;
    const failedReason = job.failedReason;
    const progress = job.progress;

    return {
      jobId: job.id,
      name: job.name,
      status: state, // 'waiting', 'active', 'completed', 'failed', 'delayed', etc.
      progress,
      result: result || null,
      failedReason: failedReason || null,
      timestamp: job.timestamp,
      processedOn: job.processedOn || null,
      finishedOn: job.finishedOn || null,
    };
  }
}
