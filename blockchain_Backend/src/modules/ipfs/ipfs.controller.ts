import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';

@Controller('ipfs')
export class IpfsController {
  @Get(':cid')
  getFile(@Param('cid') cid: string, @Res() res: Response) {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const filePath = path.join(uploadsDir, cid);

    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).send('Archivo no encontrado en IPFS (local)');
    }
  }
}
