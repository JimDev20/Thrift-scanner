import { useEffect, useRef, useState } from 'react';
import { MapPin, ScanLine, ShoppingBag } from 'lucide-react';
import { saveSettings } from '../lib/db';
import { keepStorage } from '../lib/platform';
import type { Settings } from '../lib/types';
import { Avatar } from '../ui/Avatar';
import { TierTag } from '../ui/bits';
import { BodyEditor, KindPick } from './Fit';
import { OfflineStatus } from './Settings';

export function Onboarding({ settings }: { settings: Settings }) {
  const [step, setStep] = useState(0);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step) head.current?.focus(); }, [step]);
  const done = () => { void keepStorage(); void saveSettings({ onboarded: true }); };
  return (
    <main className="onb">
      <div className="onb-in">
        <p className="onb-n">Step {step + 1} of 3</p>
        {step === 0 && <>
          <div className="label-art" aria-hidden="true"><span>Your next find</span><b>Big E</b><span>Before 1971</span><TierTag tier="MYTHIC" /></div>
          <h1 ref={head} tabIndex={-1}>Know what you are holding</h1>
          <ul className="points"><li><ScanLine /><span>Scan a tag to see the brand, how rare it is and a resale range.</span></li><li><ShoppingBag /><span>Save your finds and see how many outfits you built today.</span></li><li><MapPin /><span>Learn which shops and which days give you the rare ones.</span></li></ul></>}
        {step === 1 && <><h1 ref={head} tabIndex={-1}>Set your size</h1><p>A close guess is fine. You can change it any time.</p><div className="onb-body"><div className="stage"><Avatar body={settings.body} /></div><div><KindPick body={settings.body} /><BodyEditor body={settings.body} keys={['height', 'weight', 'foot']} /></div></div></>}
        {step === 2 && <><h1 ref={head} tabIndex={-1}>Everything stays on this phone</h1><p>No account, no fees and no ads. Your finds are stored here only, so export a backup from Settings now and then.</p><OfflineStatus /><p className="muted">Your phone will ask before the camera or location is used. You can say no to location and pick shops yourself.</p></>}
        <div className="onb-act"><button className="btn main big" onClick={() => (step < 2 ? setStep(step + 1) : done())}>{step < 2 ? 'Continue' : 'Start scanning'}</button>
          {step > 0 ? <button className="btn quiet" onClick={() => setStep(step - 1)}>Back</button> : <button className="btn quiet" onClick={done}>Skip setup</button>}</div>
      </div>
    </main>
  );
}
