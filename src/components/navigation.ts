export type RouteId = 'overview' | 'calculator' | 'compare' | 'flow' | 'lab' | 'atmosphere' | 'reference';

export const NAV_ITEMS: readonly { readonly id: RouteId; readonly label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'calculator', label: 'Calculator' },
  { id: 'compare', label: 'Comparison Studio' },
  { id: 'flow', label: 'Flow Lab' },
  { id: 'lab', label: '3D Lab' },
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'reference', label: 'Reference & Docs' },
];
