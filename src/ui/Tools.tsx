import { SlidersHorizontal } from 'lucide-react';
import { goTab } from './nav';
/** Settings. Hidden on wide screens, where the side rail shows it. */
export const Tools = () => <button className="icon-btn tools" aria-label="Settings" onClick={() => goTab('settings')}><SlidersHorizontal size={22} /></button>;
