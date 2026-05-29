import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { StorageService } from './storage.service';

@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('hash')
  async storeHash(@Body('hash') hash: string, @Body('userId') userId: string) {
    return this.storageService.storeHash(hash, userId);
  }

  @Get('job/:id')
  async getJobStatus(@Param('id') id: string) {
    return this.storageService.getJobStatus(id);
  }
}
