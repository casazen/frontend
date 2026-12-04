import { useEffect, useEffectEvent } from 'react';

export interface PropertyTextFields {
  houseRules?: string;
  listingTitle?: string;
  description?: string;
}

type Listener = (propertyId: string, fields: PropertyTextFields) => void;

const listeners = new Set<Listener>();

/** Texts of a property written from outside an open form (Ask): the form takes them, or its next save would send its old copy back over them. */
export function announcePropertyTexts(propertyId: string, fields: PropertyTextFields) {
  for (const listener of listeners) listener(propertyId, fields);
}

export function usePropertyTextUpdates(propertyId: string | null | undefined, adopt: (fields: PropertyTextFields) => void) {
  const onUpdate = useEffectEvent(adopt);
  useEffect(() => {
    if (!propertyId) return;
    const listener: Listener = (id, fields) => {
      if (id === propertyId) onUpdate(fields);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [propertyId]);
}
