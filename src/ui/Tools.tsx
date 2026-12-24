import { CircleHelp, Settings } from 'lucide-react';
import { goTab } from './nav';
/** Guide and Settings. Hidden on wide screens, where the side rail shows them. */
export const Tools = () => (
  <span className="tools">
    <button className="icon-btn" aria-label="Guide" onClick={() => goTab('guide')}><CircleHelp size={22} /></button>
    <button className="icon-btn" aria-label="Settings" onClick={() => goTab('settings')}><Settings size={22} /></button>
  </span>
);
