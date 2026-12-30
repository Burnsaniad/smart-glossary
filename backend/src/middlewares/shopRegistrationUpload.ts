import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { UnprocessableEntityError } from '../lib/errors.js';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const documentTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);

const parseShopFiles = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_SIZE, files: 4 },
  fileFilter(_req, file, callback) {
    const isImageField = file.fieldname === 'logo' || file.fieldname === 'coverImage';
    const allowed = isImageField ? imageTypes : documentTypes;
    if (!allowed.has(file.mimetype)) {
      callback(
        new UnprocessableEntityError(
          isImageField
            ? 'Shop images must be JPEG, PNG, or WebP.'
            : 'Verification documents must be JPEG, PNG, or PDF.',
        ),
      );
      return;
    }
    callback(null, true);
  },
}).fields([
  { name: 'logo', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 },
  { name: 'businessLicense', maxCount: 1 },
  { name: 'identityDocument', maxCount: 1 },
]);

export function shopRegistrationUpload(req: Request, res: Response, next: NextFunction): void {
  parseShopFiles(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      next(new UnprocessableEntityError('Uploaded shop files must be 10 MB or smaller.'));
      return;
    }
    if (error instanceof multer.MulterError) {
      next(new UnprocessableEntityError('The shop upload contains invalid or duplicate files.'));
      return;
    }
    if (error) {
      next(error);
      return;
    }

    const files = req.files as Record<string, Express.Multer.File[] | undefined> | undefined;
    for (const field of ['logo', 'coverImage']) {
      const file = files?.[field]?.[0];
      if (file?.size && file.size > 2 * 1024 * 1024) {
        next(new UnprocessableEntityError('Shop images must be 2 MB or smaller.'));
        return;
      }
      if (file?.mimetype === 'image/jpeg') {
        const valid =
          file.buffer.length >= 3 &&
          file.buffer[0] === 0xff &&
          file.buffer[1] === 0xd8 &&
          file.buffer[2] === 0xff;
        if (!valid) {
          next(new UnprocessableEntityError('Uploaded shop logo or cover is not a valid JPEG.'));
          return;
        }
      }
      if (
        file?.mimetype === 'image/png' &&
        !file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ) {
        next(new UnprocessableEntityError('Uploaded shop logo or cover is not a valid PNG.'));
        return;
      }
    }

    for (const field of ['businessLicense', 'identityDocument']) {
      const file = files?.[field]?.[0];
      if (file && file.size > 10 * 1024 * 1024) {
        next(new UnprocessableEntityError('Verification documents must be 10 MB or smaller.'));
        return;
      }
      if (file?.mimetype === 'application/pdf') {
        if (file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
          next(new UnprocessableEntityError('Uploaded business document is not a valid PDF.'));
          return;
        }
      }
    }

    next();
  });
}
