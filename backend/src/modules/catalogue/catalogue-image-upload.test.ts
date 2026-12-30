import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../middlewares/errorHandler.js';
import { productImageUpload, validateProductImage } from '../../middlewares/productImageUpload.js';

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function createUploadTestApp() {
  const app = express();
  app.post('/upload', productImageUpload, validateProductImage, (req, res) =>
    res.status(201).json({ filename: req.file?.originalname }),
  );
  app.use(errorHandler);
  return app;
}

describe('product image upload validation', () => {
  it('accepts one PNG image in memory', async () => {
    const response = await request(createUploadTestApp())
      .post('/upload')
      .attach('image', pngSignature, { filename: 'item.png', contentType: 'image/png' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ filename: 'item.png' });
  });

  it('rejects unsupported image formats and mismatched file contents', async () => {
    const unsupported = await request(createUploadTestApp())
      .post('/upload')
      .attach('image', Buffer.from('not an image'), {
        filename: 'item.gif',
        contentType: 'image/gif',
      });
    const spoofed = await request(createUploadTestApp())
      .post('/upload')
      .attach('image', Buffer.from('not a PNG'), {
        filename: 'item.png',
        contentType: 'image/png',
      });

    expect(unsupported.status).toBe(422);
    expect(unsupported.body.error.message).toMatch(/JPEG, PNG, or WebP/);
    expect(spoofed.status).toBe(422);
    expect(spoofed.body.error.message).toMatch(/not a valid/);
  });

  it('rejects files larger than 2 MB', async () => {
    const oversizedPng = Buffer.concat([pngSignature, Buffer.alloc(2 * 1024 * 1024)]);
    const response = await request(createUploadTestApp())
      .post('/upload')
      .attach('image', oversizedPng, { filename: 'large.png', contentType: 'image/png' });

    expect(response.status).toBe(422);
    expect(response.body.error.message).toBe('Image must be 2 MB or smaller.');
  });

  it('rejects a second image in the same request', async () => {
    const response = await request(createUploadTestApp())
      .post('/upload')
      .attach('image', pngSignature, { filename: 'one.png', contentType: 'image/png' })
      .attach('image', pngSignature, { filename: 'two.png', contentType: 'image/png' });

    expect(response.status).toBe(422);
    expect(response.body.error.message).toBe('Only one product image is allowed.');
  });
});
