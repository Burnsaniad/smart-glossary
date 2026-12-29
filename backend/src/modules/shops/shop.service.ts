import { ShopStatus, UserRole, UserStatus } from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../lib/errors.js';
import type {
  AssignStaffInput,
  CreateShopInput,
  RejectShopInput,
  UpdateShopInput,
} from './shop.schemas.js';
import {
  deleteProductImage,
  uploadShopImage,
  uploadVerificationDocument,
} from '../../config/cloudinary.js';
import { emitNotificationEvent } from '../notifications/notification.service.js';
import { NotificationType } from '../../generated/prisma/index.js';

export async function registerShop(
  ownerId: string,
  input: CreateShopInput,
  files?: {
    logo?: Express.Multer.File[];
    coverImage?: Express.Multer.File[];
    businessLicense?: Express.Multer.File[];
    identityDocument?: Express.Multer.File[];
  },
) {
  const prisma = getPrisma();

  const owner = await prisma.user.findUnique({ where: { id: ownerId } });
  if (!owner) {
    throw new NotFoundError('Authenticated user not found');
  }
  if (owner.status !== UserStatus.ACTIVE) {
    throw new ForbiddenError('Inactive users cannot register shops');
  }
  if (owner.role !== UserRole.CUSTOMER) {
    throw new ForbiddenError('Only customers may submit a new shop application');
  }

  const existing = await prisma.shop.findFirst({
    where: { ownerId, status: { in: [ShopStatus.PENDING, ShopStatus.APPROVED] } },
  });
  if (existing?.status === ShopStatus.PENDING) {
    throw new ConflictError('A pending shop application already exists');
  }
  if (existing?.status === ShopStatus.APPROVED) {
    throw new ConflictError('An approved shop already exists for this account');
  }

  const rejected = await prisma.shop.findFirst({
    where: { ownerId, status: ShopStatus.REJECTED },
    orderBy: { createdAt: 'desc' },
  });

  let logoUpload: Awaited<ReturnType<typeof uploadShopImage>> | undefined;
  let coverUpload: Awaited<ReturnType<typeof uploadShopImage>> | undefined;
  let licenseUpload: Awaited<ReturnType<typeof uploadVerificationDocument>> | undefined;
  let identityUpload: Awaited<ReturnType<typeof uploadVerificationDocument>> | undefined;

  try {
    if (files?.logo?.[0]) {
      logoUpload = await uploadShopImage(
        files.logo[0].buffer,
        files.logo[0].mimetype,
        'smart-grocery/shops/logos',
      );
    }
    if (files?.coverImage?.[0]) {
      coverUpload = await uploadShopImage(
        files.coverImage[0].buffer,
        files.coverImage[0].mimetype,
        'smart-grocery/shops/covers',
      );
    }
    if (files?.businessLicense?.[0]) {
      licenseUpload = await uploadVerificationDocument(
        files.businessLicense[0].buffer,
        files.businessLicense[0].mimetype,
      );
    }
    if (files?.identityDocument?.[0]) {
      identityUpload = await uploadVerificationDocument(
        files.identityDocument[0].buffer,
        files.identityDocument[0].mimetype,
      );
    }

    const applicationData = {
      ownerId,
      name: input.name,
      description: input.description,
      businessCategory: input.businessCategory,
      address: input.address,
      ...(input.phone && { phone: input.phone }),
      ...(input.email && { email: input.email }),
      ...(input.alternativePhone && { alternativePhone: input.alternativePhone }),
      ...(input.website && { website: input.website }),
      country: input.country,
      division: input.division,
      district: input.district,
      area: input.area,
      ...(input.postalCode && { postalCode: input.postalCode }),
      ...(input.latitude !== undefined && { latitude: input.latitude }),
      ...(input.longitude !== undefined && { longitude: input.longitude }),
      ...(input.openingTime && { openingTime: input.openingTime }),
      ...(input.closingTime && { closingTime: input.closingTime }),
      operatingDays: input.operatingDays ?? [],
      pickupAvailable: input.pickupAvailable ?? true,
      ...(input.businessRegistrationNumber && {
        businessRegistrationNumber: input.businessRegistrationNumber,
      }),
      ...(input.additionalNotes && { additionalNotes: input.additionalNotes }),
      termsAcceptedAt: new Date(),
      status: ShopStatus.PENDING,
      approvedById: null,
      reviewedById: null,
      approvedAt: null,
      reviewedAt: null,
      rejectionReason: null,
      ...(logoUpload && { logoUrl: logoUpload.url, logoPublicId: logoUpload.publicId }),
      ...(coverUpload && {
        coverImageUrl: coverUpload.url,
        coverImagePublicId: coverUpload.publicId,
      }),
      ...(licenseUpload && {
        businessLicenseUrl: licenseUpload.url,
        businessLicensePublicId: licenseUpload.publicId,
      }),
      ...(identityUpload && {
        identityDocumentUrl: identityUpload.url,
        identityDocumentPublicId: identityUpload.publicId,
      }),
    };

    const shop = rejected
      ? await prisma.shop.update({ where: { id: rejected.id }, data: applicationData })
      : await prisma.shop.create({ data: applicationData });

    await emitNotificationEvent({
      resourceId: shop.id,
      type: NotificationType.SYSTEM,
      title: 'Shop Application Submitted',
      message:
        'Your shop registration application has been submitted successfully and is awaiting administrator review.',
      recipientUserIds: [ownerId],
    });

    return shop;
  } catch (error: unknown) {
    await Promise.all([
      logoUpload ? deleteProductImage(logoUpload.publicId).catch(() => undefined) : undefined,
      coverUpload ? deleteProductImage(coverUpload.publicId).catch(() => undefined) : undefined,
      licenseUpload ? deleteProductImage(licenseUpload.publicId).catch(() => undefined) : undefined,
      identityUpload
        ? deleteProductImage(identityUpload.publicId).catch(() => undefined)
        : undefined,
    ]);
    throw error;
  }
}

export async function listApprovedShops() {
  return getPrisma().shop.findMany({
    where: { status: ShopStatus.APPROVED },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      ownerId: true,
      name: true,
      description: true,
      businessCategory: true,
      logoUrl: true,
      coverImageUrl: true,
      address: true,
      phone: true,
      email: true,
      website: true,
      country: true,
      division: true,
      district: true,
      area: true,
      postalCode: true,
      latitude: true,
      longitude: true,
      openingTime: true,
      closingTime: true,
      operatingDays: true,
      pickupAvailable: true,
      status: true,
      approvedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function listMyShops(userId: string, role: UserRole) {
  const prisma = getPrisma();
  if (role === UserRole.SHOP_OWNER) {
    return prisma.shop.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  if (role === UserRole.SHOP_STAFF) {
    const membership = await prisma.shopStaff.findUnique({
      where: { userId },
      include: { shop: true },
    });
    return membership ? [membership.shop] : [];
  }
  throw new ForbiddenError('Shop role required');
}

export async function getMyApplication(ownerId: string) {
  const shop = await getPrisma().shop.findFirst({
    where: { ownerId },
    orderBy: { createdAt: 'desc' },
  });
  if (!shop) {
    throw new NotFoundError('Shop application not found');
  }
  return shop;
}

export async function getShopApplication(shopId: string) {
  const shop = await getPrisma().shop.findUnique({
    where: { id: shopId },
    include: {
      owner: {
        select: { id: true, name: true, email: true, phone: true },
      },
      reviewedBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });
  if (!shop) {
    throw new NotFoundError('Shop application not found');
  }
  return shop;
}

export async function getShop(shopId: string) {
  const shop = await getPrisma().shop.findFirst({
    where: { id: shopId, status: ShopStatus.APPROVED },
    select: {
      id: true,
      ownerId: true,
      name: true,
      description: true,
      businessCategory: true,
      logoUrl: true,
      coverImageUrl: true,
      address: true,
      phone: true,
      email: true,
      website: true,
      country: true,
      division: true,
      district: true,
      area: true,
      postalCode: true,
      latitude: true,
      longitude: true,
      openingTime: true,
      closingTime: true,
      operatingDays: true,
      pickupAvailable: true,
      status: true,
      approvedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  return shop;
}

export async function updateShop(ownerId: string, shopId: string, input: UpdateShopInput) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { ownerId: true },
  });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.ownerId !== ownerId) {
    throw new ForbiddenError('You do not own this shop');
  }

  return prisma.shop.update({
    where: { id: shopId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.address !== undefined && { address: input.address }),
      ...(input.phone !== undefined && { phone: input.phone }),
    },
  });
}

export async function approveShop(adminId: string, shopId: string) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({ where: { id: shopId } });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.status === ShopStatus.APPROVED) {
    throw new ConflictError('Shop is already approved');
  }
  if (shop.status !== ShopStatus.PENDING) {
    throw new ConflictError('Only pending shop applications can be approved');
  }

  const approved = await prisma.$transaction(async (tx) => {
    const updated = await tx.shop.update({
      where: { id: shopId },
      data: {
        status: ShopStatus.APPROVED,
        approvedById: adminId,
        reviewedById: adminId,
        approvedAt: new Date(),
        reviewedAt: new Date(),
        rejectionReason: null,
      },
    });
    await tx.user.update({
      where: { id: shop.ownerId },
      data: { role: UserRole.SHOP_OWNER },
    });
    return updated;
  });

  await emitNotificationEvent({
    resourceId: shopId,
    type: NotificationType.SYSTEM,
    title: 'Shop Application Approved',
    message:
      'Your shop registration application has been approved. You can now access your Shop Owner dashboard.',
    recipientUserIds: [shop.ownerId],
  });

  return approved;
}

export async function rejectShop(adminId: string, shopId: string, input: RejectShopInput) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({ where: { id: shopId } });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.status === ShopStatus.REJECTED) {
    throw new ConflictError('Shop is already rejected');
  }
  if (shop.status !== ShopStatus.PENDING) {
    throw new ConflictError('Only pending shop applications can be rejected');
  }

  const rejected = await prisma.$transaction(async (tx) =>
    tx.shop.update({
      where: { id: shopId },
      data: {
        status: ShopStatus.REJECTED,
        reviewedById: adminId,
        reviewedAt: new Date(),
        approvedById: null,
        approvedAt: null,
        rejectionReason: input.reason,
      },
    }),
  );

  await emitNotificationEvent({
    resourceId: shopId,
    type: NotificationType.SYSTEM,
    title: 'Shop Application Rejected',
    message: `Your shop registration application requires changes. Administrator feedback: ${input.reason}`,
    recipientUserIds: [shop.ownerId],
  });

  return rejected;
}

export async function listPendingShops() {
  return getPrisma().shop.findMany({
    where: { status: ShopStatus.PENDING },
    orderBy: { createdAt: 'asc' },
  });
}

export async function listAllShops() {
  return getPrisma().shop.findMany({
    orderBy: [{ createdAt: 'desc' }],
    include: {
      owner: {
        select: { id: true, name: true, email: true },
      },
    },
  });
}

export async function assignStaff(ownerId: string, shopId: string, input: AssignStaffInput) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { ownerId: true },
  });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.ownerId !== ownerId) {
    throw new ForbiddenError('You do not own this shop');
  }

  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { shopMembership: true },
  });
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.status !== UserStatus.ACTIVE) {
    throw new UnprocessableEntityError('Only active users can be assigned as staff');
  }
  if (user.role === UserRole.ADMIN || user.role === UserRole.SHOP_OWNER) {
    throw new UnprocessableEntityError('This user cannot be assigned as shop staff');
  }
  if (user.shopMembership) {
    throw new ConflictError('User is already assigned to a shop');
  }

  return prisma.$transaction(async (tx) => {
    const membership = await tx.shopStaff.create({
      data: { shopId, userId: user.id },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { role: UserRole.SHOP_STAFF },
    });
    return membership;
  });
}

export async function removeStaff(ownerId: string, shopId: string, staffUserId: string) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { ownerId: true },
  });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.ownerId !== ownerId) {
    throw new ForbiddenError('You do not own this shop');
  }

  const membership = await prisma.shopStaff.findUnique({
    where: { userId: staffUserId },
  });
  if (membership?.shopId !== shopId) {
    throw new NotFoundError('Staff membership not found');
  }

  return prisma.$transaction(async (tx) => {
    await tx.shopStaff.delete({ where: { userId: staffUserId } });
    await tx.user.update({
      where: { id: staffUserId },
      data: { role: UserRole.CUSTOMER },
    });
  });
}

export async function listStaff(ownerId: string, shopId: string) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { ownerId: true },
  });
  if (!shop) {
    throw new NotFoundError('Shop not found');
  }
  if (shop.ownerId !== ownerId) {
    throw new ForbiddenError('You do not own this shop');
  }

  return prisma.shopStaff.findMany({
    where: { shopId },
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true, status: true, role: true },
      },
    },
    orderBy: { joinedAt: 'asc' },
  });
}
