// The HTML comes from the server (the renderer of the send, already sanitized); the frame is still sandboxed without scripts or same origin
// and the policy lets it load only https images, so a preview can never run code or call home in the host's session.
export function emailDocument(html: string): string {
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'">`,
    '<base target="_blank"><style>body{margin:0}</style></head><body>',
    html,
    '</body></html>',
  ].join('');
}

// The editor exports a whole e-mail document; only the body is kept, because the frame, the cover, the button and the footer are drawn by
// the server's renderer and the server sanitizes what is left.
export function bodyOf(documentHtml: string): string {
  const parsed = new DOMParser().parseFromString(documentHtml, 'text/html');
  parsed.querySelectorAll('script, style, head, meta, title, link').forEach((node) => node.remove());
  return parsed.body.innerHTML.trim();
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A tag the browser does not know is prose (<info@hotel.it>, <nome>): as HTML those words would vanish and the text would stay locked.
export const isHtmlBody = (body: string): boolean => {
  if (!/<[a-z]/i.test(body)) return false;
  const parsed = new DOMParser().parseFromString(body, 'text/html');
  return Array.from(parsed.body.querySelectorAll('*')).some((element) => !(element instanceof HTMLUnknownElement));
};

// A campaign written by hand is plain text: in a frame its line breaks would collapse, so it is escaped and kept as the guest reads it.
export function messageDocument(body: string): string {
  return emailDocument(
    isHtmlBody(body)
      ? body
      : `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.55;color:#1f2933;padding:24px;white-space:pre-wrap">${escapeHtml(body)}</div>`,
  );
}
