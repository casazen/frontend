import { FileClock, FileMinus, FileText, ReceiptText, type LucideIcon } from 'lucide-react';

const KIND_ICONS: Readonly<Record<string, LucideIcon>> = {
  Invoice: FileText,
  Receipt: ReceiptText,
  CreditNote: FileMinus,
  Proforma: FileClock,
};

export function kindIconOf(kind: string): LucideIcon {
  return Object.hasOwn(KIND_ICONS, kind) ? KIND_ICONS[kind] : FileText;
}
