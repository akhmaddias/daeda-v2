import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';

export const dishId = z.string().regex(/^[A-Za-z0-9_-]{1,150}$/);
export const tenge = z.number().int().min(0).max(10_000_000);

export const availabilitySchema = z.strictObject({
  sunday: z.boolean(),
  monday: z.boolean(),
  tuesday: z.boolean(),
  wednesday: z.boolean(),
  thursday: z.boolean(),
  friday: z.boolean(),
  saturday: z.boolean(),
});

export const scheduleFields = {
  availability: availabilitySchema,
  kitchen1: z.boolean(),
  kitchen2: z.boolean(),
  addonIds: z.array(dishId).max(30).refine((ids) => new Set(ids).size === ids.length),
};

export type Schedule = z.infer<z.ZodObject<typeof scheduleFields>>;
export type CatalogDish = Schedule & {
  name: string;
  category: string;
  priceFull: number;
  priceHalf: number | null;
  active: boolean;
  archived?: boolean;
  revision?: number;
};

export function validateInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HttpsError('invalid-argument', 'Проверьте значения в форме.', {
      field: result.error.issues[0]?.path.join('.'),
    });
  }
  return result.data;
}
