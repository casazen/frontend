const PHONE = /(?<![\w-])(?:\+|00)?\d(?:[\s()./-]{0,2}\d){8,14}(?!\w)/;
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i;
const ADDRESS = /(?:https?:\/\/|www\.)\S+|(?<![\w@.])[a-z0-9-]+\.(?:com|it|net|org|eu|ch|info|house|rentals)(?![\w])/i;

/** What the channels do not take in a text: a phone number, an email or the address of a site. */
export function hasContact(text: string): boolean {
  return PHONE.test(text) || EMAIL.test(text) || ADDRESS.test(text);
}

/** Takes away the whole sentence, so that no «Call us at» is left hanging. */
export function withoutContacts(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      if (!hasContact(line)) return line;
      return line.split(/(?<=[.!?])\s+/).filter((sentence) => !hasContact(sentence)).join(' ');
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
