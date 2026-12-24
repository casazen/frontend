/** A refusal the panel already put in words: shown as it is. Every other error goes through the words of the server. */
export class KnownPanelError extends Error {}

export function knownPanelMessage(error: unknown): string | undefined {
  return error instanceof KnownPanelError ? error.message : undefined;
}
