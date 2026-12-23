import { StayGuestDocumentFields, StayGuestPersonalFields, VehiclePlateField } from '@/features/checkin/components/stay-guest-fields';
import type { StayGuestsFormState } from '../use-stay-guests-form';

/** The fields of one guest of the stay, inside the form of `useStayGuestsForm`. */
export function StayGuestFormFields({ guests, index }: { guests: StayGuestsFormState; index: number }) {
  const level = guests.documentLevels[index] ?? null;
  return (
    <div className="space-y-3">
      <StayGuestPersonalFields
        index={index}
        arrivalDate={guests.arrivalDate}
        source={guests.source}
        requiredFields={guests.statisticalFields}
        swiss={guests.swiss}
        onLeaderTypeChange={index === 0 ? guests.changeLeaderType : undefined}
        onRemove={index > 0 ? () => guests.removeGuest(index) : undefined}
      />
      {level !== null && <StayGuestDocumentFields index={index} source={guests.source} level={level} />}
    </div>
  );
}

export function StayPlateField({ guests }: { guests: StayGuestsFormState }) {
  return guests.asksPlate ? <VehiclePlateField /> : null;
}
