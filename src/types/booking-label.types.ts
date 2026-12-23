export interface BookingLabel {
  id: string;
  name: string;
  color: string;
}

export interface BookingLabelWithCount extends BookingLabel {
  bookingCount: number;
}

export type BookingLabelInput = Pick<BookingLabel, 'name' | 'color'>;
