import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  env: {
    CLOUDINARY_URL: '',
    CLOUDINARY_CLOUD_NAME: '',
    CLOUDINARY_API_KEY: '',
    CLOUDINARY_API_SECRET: '',
  },
  configure: vi.fn(),
  upload: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock('./env.js', () => ({ env: mocks.env }));
vi.mock('cloudinary', () => ({
  v2: {
    config: mocks.configure,
    uploader: { upload: mocks.upload, destroy: mocks.destroy },
  },
}));

import { deleteProductImage, uploadProductImage } from './cloudinary.js';

describe('Cloudinary product image configuration', () => {
  beforeEach(() => {
    mocks.env.CLOUDINARY_URL = '';
    mocks.env.CLOUDINARY_CLOUD_NAME = '';
    mocks.env.CLOUDINARY_API_KEY = '';
    mocks.env.CLOUDINARY_API_SECRET = '';
    vi.clearAllMocks();
  });

  it('does not require Cloudinary configuration until an image operation is requested', async () => {
    await expect(uploadProductImage(Buffer.from('image'), 'image/png')).rejects.toThrow(
      'Configure CLOUDINARY_URL',
    );
    expect(mocks.configure).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('configures Cloudinary from separate account credentials', async () => {
    mocks.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    mocks.env.CLOUDINARY_API_KEY = 'api-key';
    mocks.env.CLOUDINARY_API_SECRET = 'api-secret';
    mocks.upload.mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/item.png',
      public_id: 'smart-grocery/products/item',
    });

    await expect(uploadProductImage(Buffer.from('image'), 'image/png')).resolves.toEqual({
      url: 'https://res.cloudinary.com/demo-cloud/image/upload/item.png',
      publicId: 'smart-grocery/products/item',
    });
    expect(mocks.configure).toHaveBeenCalledWith({
      cloud_name: 'demo-cloud',
      api_key: 'api-key',
      api_secret: 'api-secret',
      secure: true,
    });
  });

  it('configures Cloudinary and returns the hosted image details', async () => {
    mocks.env.CLOUDINARY_URL = 'cloudinary://url-key:url-secret@demo-cloud';
    mocks.env.CLOUDINARY_API_KEY = 'api-key';
    mocks.env.CLOUDINARY_API_SECRET = 'api-secret';
    mocks.upload.mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/item.png',
      public_id: 'smart-grocery/products/item',
    });

    await expect(uploadProductImage(Buffer.from('image'), 'image/png')).resolves.toEqual({
      url: 'https://res.cloudinary.com/demo-cloud/image/upload/item.png',
      publicId: 'smart-grocery/products/item',
    });
    expect(mocks.configure).toHaveBeenCalledWith({
      cloud_name: 'demo-cloud',
      api_key: 'api-key',
      api_secret: 'api-secret',
      secure: true,
    });
    expect(mocks.upload).toHaveBeenCalledWith(
      `data:image/png;base64,${Buffer.from('image').toString('base64')}`,
      { folder: 'smart-grocery/products', resource_type: 'image' },
    );
  });

  it('deletes a Cloudinary image through its public ID', async () => {
    mocks.env.CLOUDINARY_URL = 'cloudinary://url-key:url-secret@demo-cloud';
    mocks.destroy.mockResolvedValue({ result: 'ok' });

    await expect(deleteProductImage('smart-grocery/products/item')).resolves.toBeUndefined();
    expect(mocks.destroy).toHaveBeenCalledWith('smart-grocery/products/item');
  });
});
