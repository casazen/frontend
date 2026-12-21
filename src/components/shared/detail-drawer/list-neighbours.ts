/** The previous and the next row around `id` in the rows as the list shows them; `null` at the ends or when `id` is not among them. */
export function neighbours<Row extends { id: string }>(rows: readonly Row[], id: string) {
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return { index: -1, previous: null, next: null };
  return { index, previous: rows[index - 1] ?? null, next: rows[index + 1] ?? null };
}
