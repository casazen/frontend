import { StayGuestsEditor } from '@/features/alloggiati/components/stay-guests-editor';

interface TicinoGuestsEditorProps {
  bookingId: string;
  onClose: () => void;
}

/** «Completa i dati» of a guest the file of the Ticino police leaves out: the host never leaves the notification to finish what the file needs. */
export function TicinoGuestsEditor({ bookingId, onClose }: TicinoGuestsEditorProps) {
  return <StayGuestsEditor bookingId={bookingId} onClose={onClose} waitTestId="ticino-guests-editor-wait" />;
}
