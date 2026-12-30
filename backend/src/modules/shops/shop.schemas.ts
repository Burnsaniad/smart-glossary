import { z } from 'zod';

export const createShopSchema = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(1000),
  businessCategory: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(5).max(30),
  email: z.email().trim().toLowerCase().optional().or(z.literal('')),
  alternativePhone: z.string().trim().max(30).optional(),
  website: z.url().trim().optional().or(z.literal('')),
  country: z.string().trim().min(2).max(100),
  division: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  area: z.string().trim().min(1).max(200),
  address: z.string().trim().min(5).max(300),
  postalCode: z.string().trim().max(20).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  openingTime: z.string().trim().max(10).optional(),
  closingTime: z.string().trim().max(10).optional(),
  operatingDays: z.array(z.string().trim().min(1).max(20)).max(7).optional(),
  pickupAvailable: z.boolean().optional(),
  businessRegistrationNumber: z.string().trim().max(100).optional(),
  additionalNotes: z.string().trim().max(1000).optional(),
  termsAccepted: z.literal(true, {
    error: 'You must confirm that the application information is accurate.',
  }),
});

export const updateShopSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    address: z.string().trim().min(5).max(300).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one shop field is required');

export const assignStaffSchema = z.object({
  email: z.email().trim().toLowerCase(),
});

export const rejectShopSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
});

export type CreateShopInput = z.infer<typeof createShopSchema>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
export type AssignStaffInput = z.infer<typeof assignStaffSchema>;
export type RejectShopInput = z.infer<typeof rejectShopSchema>;
