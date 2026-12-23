import { createLucideIcon } from 'lucide-react';

export const HalfCollected = createLucideIcon('half-collected', [
  ['circle', { cx: '12', cy: '12', r: '10', key: 'ring' }],
  ['path', { d: 'M12 2v20', key: 'half' }],
  ['path', { d: 'M12 7h5', key: 'top' }],
  ['path', { d: 'M12 12h7', key: 'middle' }],
  ['path', { d: 'M12 17h5', key: 'bottom' }],
]);
