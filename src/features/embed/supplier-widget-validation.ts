// Never trust the query string or a declared referrer. Only the browser identifies the actual direct parent.
export function supplierParentOrigin(event: MessageEvent, frame: Window): string | null {
  return frame.parent !== frame && frame.parent === frame.top && event.source === frame.parent &&
    event.data?.type === 'casazen:supplier:init' && /^https:\/\/[a-z0-9.-]+$/.test(event.origin)
    ? event.origin : null;
}
