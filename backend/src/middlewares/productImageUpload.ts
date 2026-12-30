import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { UnprocessableEntityError } from '../lib/errors.js';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const parseProductImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
  fileFilter(_req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      callback(new UnprocessableEntityError('Image must be JPEG, PNG, or WebP.'));
      return;
    }
    callback(null, true);
  },
}).single('image');

export function productImageUpload(req: Request, res: Response, next: NextFunction): void {
  parseProductImage(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      next(new UnprocessableEntityError('Image must be 2 MB or smaller.'));
      return;
    }
    if (
      error instanceof multer.MulterError &&
      (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT')
    ) {
      next(new UnprocessableEntityError('Only one product image is allowed.'));
      return;
    }
    if (error) {
      next(error);
      return;
    }

    next();
  });
}

export function validateProductImage(req: Request, _res: Response, next: NextFunction): void {
  const file = req.file;
  if (!file) {
    next();
    return;
  }

  const bytes = file.buffer;
  const isJpeg =
    file.mimetype === 'image/jpeg' &&
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;
  const isPng =
    file.mimetype === 'image/png' &&
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp =
    file.mimetype === 'image/webp' &&
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    next(new UnprocessableEntityError('Uploaded file is not a valid JPEG, PNG, or WebP image.'));
    return;
  }

  next();
}
