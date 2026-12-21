import type { Settings } from '@/stores/settings';

export const ACCENTS: { id: Settings['accent']; label: string; hex: string }[] = [
  { id: 'blue', label: 'Blue', hex: '#5b9cf6' },
  { id: 'violet', label: 'Violet', hex: '#a78bfa' },
  { id: 'teal', label: 'Teal', hex: '#2dd4bf' },
  { id: 'lime', label: 'Lime', hex: '#a3e635' },
  { id: 'coral', label: 'Coral', hex: '#fb7185' },
  { id: 'amber', label: 'Amber', hex: '#fbbf24' },
];

export const ACCENT_HEX = Object.fromEntries(ACCENTS.map((a) => [a.id, a.hex])) as Record<Settings['accent'], string>;
