import { env } from './env.js';
import { ServiceUnavailableError } from '../lib/errors.js';

export interface CloudinaryImage {
  url: string;
  publicId: string;
}

async function configureCloudinary() {
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    const { v2: cloudinary } = await import('cloudinary');
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    return cloudinary;
  }

  if (!env.CLOUDINARY_URL) {
    throw new ServiceUnavailableError(
      'Product image uploads are unavailable. Configure CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the backend environment.',
    );
  }

  let cloudinaryUrl: URL;
  try {
    cloudinaryUrl = new URL(env.CLOUDINARY_URL);
  } catch {
    throw new ServiceUnavailableError('CLOUDINARY_URL is not a valid Cloudinary URL.');
  }

  if (
    cloudinaryUrl.protocol !== 'cloudinary:' ||
    !cloudinaryUrl.hostname ||
    (!env.CLOUDINARY_API_KEY && !cloudinaryUrl.username) ||
    (!env.CLOUDINARY_API_SECRET && !cloudinaryUrl.password)
  ) {
    throw new ServiceUnavailableError(
      'Cloudinary configuration is incomplete. Set CLOUDINARY_URL and its API credentials.',
    );
  }

  const { v2: cloudinary } = await import('cloudinary');
  cloudinary.config({
    cloud_name: cloudinaryUrl.hostname,
    api_key: env.CLOUDINARY_API_KEY || decodeURIComponent(cloudinaryUrl.username),
    api_secret: env.CLOUDINARY_API_SECRET || decodeURIComponent(cloudinaryUrl.password),
    secure: true,
  });
  return cloudinary;
}

export async function uploadProductImage(
  buffer: Buffer,
  mimeType: string,
): Promise<CloudinaryImage> {
  const client = await configureCloudinary();
  const encoded = buffer.toString('base64');
  const result = await client.uploader.upload(`data:${mimeType};base64,${encoded}`, {
    folder: 'smart-grocery/products',
    resource_type: 'image',
  });
  return { url: result.secure_url, publicId: result.public_id };
}

export async function deleteProductImage(publicId: string): Promise<void> {
  const client = await configureCloudinary();
  const response: unknown = await client.uploader.destroy(publicId);
  if (
    typeof response !== 'object' ||
    response === null ||
    !('result' in response) ||
    typeof response.result !== 'string'
  ) {
    throw new Error('Cloudinary image deletion returned an invalid response.');
  }

  if (response.result !== 'ok' && response.result !== 'not found') {
    throw new Error(`Cloudinary image deletion failed (${response.result}).`);
  }
}

export async function uploadShopImage(
  buffer: Buffer,
  mimeType: string,
  folder: 'smart-grocery/shops/logos' | 'smart-grocery/shops/covers',
): Promise<CloudinaryImage> {
  const client = await configureCloudinary();
  const result = await client.uploader.upload(
    `data:${mimeType};base64,${buffer.toString('base64')}`,
    { folder, resource_type: 'image' },
  );
  return { url: result.secure_url, publicId: result.public_id };
}

export async function uploadVerificationDocument(
  buffer: Buffer,
  mimeType: string,
): Promise<CloudinaryImage> {
  const client = await configureCloudinary();
  const result = await client.uploader.upload(
    `data:${mimeType};base64,${buffer.toString('base64')}`,
    {
      folder: 'smart-grocery/shops/private-verification',
      resource_type: 'auto',
      access_mode: 'authenticated',
      type: 'authenticated',
    },
  );
  return { url: result.secure_url, publicId: result.public_id };
}
