export interface ManualEvent {
  name: string;
  date: string;
  note: string;
  // A hand-written event has no public source, so it reaches the AI as this sentence of the brief, never as a source event.
  brief: string;
}

// The sentence of a hand-added event leaves the text with the event, so the AI never reads an event the host took back
// or two events at once; a sentence the host edited no longer matches and stays, because it is the host's text now.
export function replaceManualEvent(text: string, previous: ManualEvent | null, next: ManualEvent | null): string {
  const kept = previous ? text.replace(previous.brief, '') : text;
  return [kept.replace(/\n{3,}/g, '\n\n').trim(), next?.brief ?? ''].filter(Boolean).join('\n\n');
}
