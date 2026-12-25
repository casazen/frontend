/** The page is opened as large as the place it is shown in, so that its words are readable without enlarging them. */
export function pageSize(): { width: number; height: number } {
  const margins = 48;
  return {
    width: Math.round(Math.max(280, Math.min(window.innerWidth, 512) - margins)),
    height: Math.round(Math.min(620, Math.max(340, window.innerHeight * 0.5))),
  };
}
