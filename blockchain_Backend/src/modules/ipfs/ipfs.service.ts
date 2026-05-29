import { Injectable, Logger } from '@nestjs/common';
import FormData = require('form-data');
import axios from 'axios';

@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);
  private readonly pinataJwt = process.env.PINATA_JWT;
  private readonly pinataGateway = process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs/';

  /**
   * Uploads a buffer to IPFS via Pinata.
   * @param buffer File buffer to upload
   * @param filename Name of the file for Pinata metadata
   * @returns IPFS CID (hash) of the uploaded file
   */
  async uploadDocument(buffer: Buffer, filename: string): Promise<string> {
    if (!this.pinataJwt) {
      this.logger.warn('PINATA_JWT no está configurado. Guardando archivo localmente en ./uploads');
      const fs = require('fs');
      const path = require('path');
      const uploadsDir = path.join(process.cwd(), 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir);
      }
      const cid = 'QmLocalHash' + Date.now();
      fs.writeFileSync(path.join(uploadsDir, cid), buffer);
      return cid;
    }

    try {
      this.logger.log(`Subiendo documento ${filename} a IPFS (Pinata)...`);
      const formData = new FormData();
      
      // Pinata expects a read stream, buffer can be attached as a stream
      formData.append('file', buffer, {
        filename,
        contentType: 'application/pdf',
      });

      const response = await axios.post(
        'https://api.pinata.cloud/pinning/pinFileToIPFS',
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            Authorization: `Bearer ${this.pinataJwt}`,
          },
        },
      );

      const cid = response.data.IpfsHash;
      this.logger.log(`Documento subido exitosamente a IPFS. CID: ${cid}`);
      return cid;
    } catch (error) {
      this.logger.error('Error subiendo a IPFS Pinata:', error.response?.data || error.message);
      throw new Error('No se pudo subir el archivo a IPFS.');
    }
  }

  /**
   * Generates a URL to retrieve the document via an IPFS Gateway.
   * @param cid The IPFS CID
   */
  getDocumentUrl(cid: string): string {
    return `${this.pinataGateway}${cid}`;
  }
}
