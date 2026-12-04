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
