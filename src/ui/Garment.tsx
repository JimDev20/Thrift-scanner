import type { Category } from '../lib/types';
const D: Record<Category, string> = {
  top: 'M17 8 8 13l4 9 5-2v20h14V20l5 2 4-9-9-5q-7 6-14 0z', outer: 'M17 7 8 12 5 34h7l2-10v17h9V12zM31 7l9 5 3 22h-7l-2-10v17h-9V12z',
  bottom: 'M14 7h20l3 34h-9l-4-22-4 22h-9z', dress: 'M18 6v6q6 5 12 0V6l3 1-2 12 8 22H9l8-22-2-12z', footwear: 'M11 13h13v9l14 6q3 2 3 6H11zM10 36h32v4H10z', accessory: 'M10 19h28v22H10zM17 19v-4a7 7 0 0 1 14 0v4h-3v-4a4 4 0 0 0-8 0v4z',
};
/** Drawn stand-in for a photo: the app stores no pictures, which keeps it small. */
export const Garment = ({ cat }: { cat: Category }) => <svg className="garment" viewBox="0 0 48 48" aria-hidden="true"><path d={D[cat]} fill="currentColor" stroke="#24262b" strokeWidth="1" strokeLinejoin="round" /></svg>;
export const Hanger = ({ size = 24, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.5 6.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.4v.6l8.9 5.7c1.3.9.7 3-1 3H4.1c-1.7 0-2.300-2.1-1-3L12 10.8" /></svg>
);
