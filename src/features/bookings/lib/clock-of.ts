export const clockOf = (value: string | null | undefined) => (value && /^\d{1,2}:\d{2}/.test(value) ? value.slice(0, value.indexOf(':') + 3) : '');
