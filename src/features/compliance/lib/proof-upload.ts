const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export const PROOF_ACCEPT = ['.pdf', '.jpg', '.jpeg', '.png', ...PROOF_TYPES];

/** A file without a type is left to the server, which reads its content. */
export function isProofFile(file: File): boolean {
  return file.type === '' || PROOF_TYPES.includes(file.type);
}
