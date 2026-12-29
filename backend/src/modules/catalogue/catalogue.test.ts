import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopStatus, UserRole } from '../../generated/prisma/index.js';
import { ForbiddenError, NotFoundError, UnprocessableEntityError } from '../../lib/errors.js';
import {
  createCategory,
  createProduct,
  deleteProduct,
  getPublicProduct,
  listPublicProducts,
  updateProduct,
} from './catalogue.service.js';
import { createProductSchema, updateProductSchema } from './catalogue.schemas.js';

const mocks = vi.hoisted(() => ({
  shopFindFirst: vi.fn(),
  categoryFindFirst: vi.fn(),
  categoryCreate: vi.fn(),
  categoryFindMany: vi.fn(),
  productFindFirst: vi.fn(),
  productFindMany: vi.fn(),
  productCreate: vi.fn(),
  productUpdate: vi.fn(),
  productDelete: vi.fn(),
  uploadProductImage: vi.fn(),
  deleteProductImage: vi.fn(),
}));

vi.mock('../../config/cloudinary.js', () => ({
  uploadProductImage: mocks.uploadProductImage,
  deleteProductImage: mocks.deleteProductImage,
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    shop: { findFirst: mocks.shopFindFirst },
    category: {
      findFirst: mocks.categoryFindFirst,
      findMany: mocks.categoryFindMany,
      create: mocks.categoryCreate,
    },
    product: {
      findFirst: mocks.productFindFirst,
      findMany: mocks.productFindMany,
      create: mocks.productCreate,
      update: mocks.productUpdate,
      delete: mocks.productDelete,
    },
  }),
}));

describe('catalogue management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteProductImage.mockResolvedValue(undefined);
  });

  it('creates a category for a shop', async () => {
    mocks.categoryCreate.mockResolvedValue({
      id: 'category-1',
      shopId: 'shop-1',
      name: 'Fruit',
    });

    await expect(
      createCategory('shop-1', { name: 'Fruit', description: 'Fresh fruit' }),
    ).resolves.toMatchObject({ id: 'category-1' });
  });

  it('replaces an image only after the database update succeeds', async () => {
    mocks.productFindFirst.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      imagePublicId: 'products/old',
    });
    mocks.uploadProductImage.mockResolvedValue({
      url: 'https://image.test/new.png',
      publicId: 'products/new',
    });
    mocks.productUpdate.mockResolvedValue({
      id: 'product-1',
      imageUrl: 'https://image.test/new.png',
      imagePublicId: 'products/new',
    });

    await expect(
      updateProduct(
        'shop-1',
        'product-1',
        UserRole.SHOP_STAFF,
        {},
        { buffer: Buffer.from('image'), mimetype: 'image/png' },
      ),
    ).resolves.toMatchObject({ imageUrl: 'https://image.test/new.png' });
    const updateOrder = mocks.productUpdate.mock.invocationCallOrder[0] ?? Infinity;
    const deleteOrder = mocks.deleteProductImage.mock.invocationCallOrder[0] ?? -Infinity;
    expect(updateOrder).toBeLessThan(deleteOrder);
    expect(mocks.deleteProductImage).toHaveBeenCalledWith('products/old');
  });

  it('cleans up the replacement image and preserves the current image on update failure', async () => {
    mocks.productFindFirst.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      imagePublicId: 'products/old',
    });
    mocks.uploadProductImage.mockResolvedValue({
      url: 'https://image.test/new.png',
      publicId: 'products/new',
    });
    mocks.productUpdate.mockRejectedValue(new Error('database persistence failed'));

    await expect(
      updateProduct(
        'shop-1',
        'product-1',
        UserRole.SHOP_STAFF,
        {},
        { buffer: Buffer.from('image'), mimetype: 'image/png' },
      ),
    ).rejects.toThrow('database persistence failed');
    expect(mocks.deleteProductImage).toHaveBeenCalledWith('products/new');
    expect(mocks.deleteProductImage).not.toHaveBeenCalledWith('products/old');
  });

  it('deletes the associated Cloudinary image after deleting the product', async () => {
    mocks.productFindFirst.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      imagePublicId: 'products/apple',
    });
    mocks.productDelete.mockResolvedValue({ id: 'product-1' });

    await deleteProduct('shop-1', 'product-1');

    expect(mocks.productDelete).toHaveBeenCalledWith({ where: { id: 'product-1' } });
    expect(mocks.deleteProductImage).toHaveBeenCalledWith('products/apple');
  });

  it('rejects a product category from another shop', async () => {
    mocks.categoryFindFirst.mockResolvedValue(null);

    await expect(
      createProduct('shop-1', {
        categoryId: 'category-2',
        name: 'Apple',
        price: '2.50',
        unit: 'kg',
        stockQuantity: 0,
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityError);
  });

  it('creates a product in a matching category', async () => {
    mocks.categoryFindFirst.mockResolvedValue({ id: 'category-1', shopId: 'shop-1' });
    mocks.productCreate.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      categoryId: 'category-1',
      name: 'Apple',
      price: '2.50',
      unit: 'kg',
    });

    await expect(
      createProduct('shop-1', {
        categoryId: 'category-1',
        name: 'Apple',
        price: '2.50',
        unit: 'kg',
        stockQuantity: 12,
      }),
    ).resolves.toMatchObject({ name: 'Apple' });
    expect(mocks.uploadProductImage).not.toHaveBeenCalled();
    expect(mocks.productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ stockQuantity: 12 }),
      }),
    );
  });

  it('accepts zero and positive whole-number stock but rejects invalid quantities', () => {
    const product = {
      categoryId: 'category-1',
      name: 'Apple',
      price: '2.50',
      unit: 'kg',
    };

    expect(createProductSchema.parse({ ...product, stockQuantity: '0' }).stockQuantity).toBe(0);
    expect(updateProductSchema.parse({ stockQuantity: '12' }).stockQuantity).toBe(12);
    for (const stockQuantity of ['-1', '1.5', '1e2', '']) {
      expect(() => createProductSchema.parse({ ...product, stockQuantity })).toThrow();
    }
  });

  it('accepts multipart availability values and rejects negative prices', () => {
    const product = {
      categoryId: 'category-1',
      name: 'Apple',
      price: '2.50',
      unit: 'kg',
      stockQuantity: '1',
    };
    expect(createProductSchema.parse({ ...product, isAvailable: 'false' }).isAvailable).toBe(false);
    expect(createProductSchema.parse({ ...product, isAvailable: 'true' }).isAvailable).toBe(true);
    expect(() => createProductSchema.parse({ ...product, price: '-1' })).toThrow();
  });

  it('creates and stores a Cloudinary image for a product', async () => {
    mocks.categoryFindFirst.mockResolvedValue({ id: 'category-1', shopId: 'shop-1' });
    mocks.uploadProductImage.mockResolvedValue({
      url: 'https://res.cloudinary.com/demo/image/upload/apple.png',
      publicId: 'products/apple',
    });
    mocks.productCreate.mockResolvedValue({
      id: 'product-1',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/apple.png',
      imagePublicId: 'products/apple',
    });
    const image = { buffer: Buffer.from('image'), mimetype: 'image/png' };

    await expect(
      createProduct(
        'shop-1',
        {
          categoryId: 'category-1',
          name: 'Apple',
          price: '2.50',
          unit: 'kg',
          stockQuantity: 0,
        },
        image,
      ),
    ).resolves.toMatchObject({
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/apple.png',
      imagePublicId: 'products/apple',
    });
    expect(mocks.uploadProductImage).toHaveBeenCalledWith(image.buffer, image.mimetype);
  });

  it('does not persist a product when the Cloudinary upload fails', async () => {
    mocks.categoryFindFirst.mockResolvedValue({ id: 'category-1', shopId: 'shop-1' });
    mocks.uploadProductImage.mockRejectedValue(new Error('Cloudinary upload failed'));

    await expect(
      createProduct(
        'shop-1',
        {
          categoryId: 'category-1',
          name: 'Apple',
          price: '2.50',
          unit: 'kg',
          stockQuantity: 0,
        },
        { buffer: Buffer.from('image'), mimetype: 'image/png' },
      ),
    ).rejects.toThrow('Cloudinary upload failed');
    expect(mocks.productCreate).not.toHaveBeenCalled();
  });

  it('cleans up an uploaded image when product persistence fails', async () => {
    const image = { buffer: Buffer.from('image'), mimetype: 'image/png' };
    mocks.categoryFindFirst.mockResolvedValue({ id: 'category-1', shopId: 'shop-1' });
    mocks.uploadProductImage.mockResolvedValue({
      url: 'https://image.test/new.png',
      publicId: 'new',
    });
    mocks.productCreate.mockRejectedValue(new Error('database persistence failed'));

    await expect(
      createProduct(
        'shop-1',
        {
          categoryId: 'category-1',
          name: 'Apple',
          price: '2.50',
          unit: 'kg',
          stockQuantity: 0,
        },
        image,
      ),
    ).rejects.toThrow('database persistence failed');
    expect(mocks.deleteProductImage).toHaveBeenCalledWith('new');
  });

  it('allows only owners to change price, availability, or stock', async () => {
    await expect(
      updateProduct('shop-1', 'product-1', UserRole.SHOP_STAFF, { price: '3.00' }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      updateProduct('shop-1', 'product-1', UserRole.SHOP_STAFF, { isAvailable: false }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      updateProduct('shop-1', 'product-1', UserRole.SHOP_STAFF, { stockQuantity: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('allows an owner to update price and availability', async () => {
    mocks.productFindFirst.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      name: 'Apple',
    });
    mocks.productUpdate.mockResolvedValue({
      id: 'product-1',
      price: '3.00',
      isAvailable: false,
    });

    await expect(
      updateProduct('shop-1', 'product-1', UserRole.SHOP_OWNER, {
        price: '3.00',
        isAvailable: false,
        stockQuantity: 5,
      }),
    ).resolves.toMatchObject({ price: '3.00', isAvailable: false });
    expect(mocks.productUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ stockQuantity: 5 }),
      }),
    );
  });

  it('exposes only available products from approved shops', async () => {
    mocks.shopFindFirst.mockResolvedValue({
      id: 'shop-1',
      status: ShopStatus.APPROVED,
    });
    mocks.productFindFirst.mockResolvedValue({
      id: 'product-1',
      shopId: 'shop-1',
      isAvailable: true,
    });

    await expect(getPublicProduct('shop-1', 'product-1')).resolves.toMatchObject({
      id: 'product-1',
    });
  });

  it('lists only available products after confirming the shop is approved', async () => {
    mocks.shopFindFirst.mockResolvedValue({
      id: 'shop-1',
      status: ShopStatus.APPROVED,
    });
    mocks.productFindMany.mockResolvedValue([]);

    await expect(listPublicProducts('shop-1')).resolves.toEqual([]);

    expect(mocks.shopFindFirst).toHaveBeenCalledWith({
      where: { id: 'shop-1', status: ShopStatus.APPROVED },
    });
    expect(mocks.productFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { shopId: 'shop-1', isAvailable: true },
      }),
    );
  });

  it('rejects public products for unknown or unapproved shops', async () => {
    mocks.shopFindFirst.mockResolvedValue(null);

    await expect(getPublicProduct('shop-1', 'product-1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
