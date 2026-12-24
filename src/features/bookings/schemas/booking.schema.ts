import { z } from 'zod';

const bookingFieldsSchema = z.object({
  propertyId: z.string().min(1, 'booking.validation.propertyId.required'),
  checkInDate: z.string().min(1, 'booking.validation.checkInDate.required'),
  checkOutDate: z.string().min(1, 'booking.validation.checkOutDate.required'),
  numberOfGuests: z
    .number({ error: 'booking.validation.numberOfGuests.min' })
    .int('booking.validation.numberOfGuests.min')
    .min(1, 'booking.validation.numberOfGuests.min')
    .max(100),
  numberOfChildren: z
    .number({ error: 'booking.validation.numberOfChildren.invalid' })
    .int('booking.validation.numberOfChildren.invalid')
    .min(0, 'booking.validation.numberOfChildren.invalid'),
  specialRequests: z.string().max(1000).optional(),
});

export const bookingFormSchema = bookingFieldsSchema.superRefine((data, ctx) => {
    if (data.checkInDate && data.checkOutDate && data.checkOutDate <= data.checkInDate) {
      ctx.addIssue({ code: 'custom', path: ['checkOutDate'], message: 'booking.validation.checkOutDate.afterCheckIn' });
    }
    if (data.numberOfChildren >= data.numberOfGuests) {
      ctx.addIssue({
        code: 'custom',
        path: ['numberOfChildren'],
        message: 'booking.validation.numberOfChildren.lessThanGuests',
      });
    }
});

export type BookingFormValues = z.infer<typeof bookingFieldsSchema>;
