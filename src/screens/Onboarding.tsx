import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, MapPin, ScanBarcode, ShieldCheck, ShoppingBag } from 'lucide-react';
import { saveSettings } from '../lib/db';
import { keepStorage } from '../lib/platform';
import type { Settings } from '../lib/types';
import { LocalPill, TierTag } from '../ui/bits';
import { BodyProfile } from './Fit';
import { OfflineStatus } from './Settings';

export function Onboarding({ settings }: { settings: Settings }) {
  const [step, setStep] = useState(1);
  const head = useRef<HTMLHeadingElement>(null), box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); if (step > 1) head.current?.focus(); }, [step]);
  const done = () => { void keepStorage(); void saveSettings({ onboarded: true }); };
  return (
    <main className={`onb s${step}`} ref={box}>
      <div className="strip"><LocalPill /></div>
      <div className="onb-in">
        <div className="onb-bar">{step > 1 && <button className="icon-btn" aria-label="Back" onClick={() => setStep(1)}><ArrowLeft size={22} /></button>}<div className="grow"><p className="row between"><span>Step {step} of 2 • {step === 1 ? 'Welcome' : 'Size Profile'}</span><b className="gold-t num">{step * 50}%</b></p><div className="prog"><i style={{ width: `${step * 50}%` }} /></div></div></div>
        {step === 1 ? <>
          <div className="label-art" aria-hidden="true"><i /><i /><i /><i /><div><span>Your next find</span><b>Big E</b><span>Before 1971</span></div></div>
          <div className="center row"><TierTag tier="MYTHIC" full /></div>
          <h1 ref={head} tabIndex={-1}>Know what you are holding</h1>
          <ul className="points"><li><ScanBarcode /><span>Scan a tag to see the brand, how rare it is and a resale range.</span></li><li><ShoppingBag /><span>Save your finds and see how many outfits you built today.</span></li><li><MapPin /><span>Learn which shops and which days give you the rare ones.</span></li><li><ShieldCheck /><span>No account, no fees, no ads. Everything stays on this phone.</span></li></ul>
          <OfflineStatus /></>
          : <><h1 ref={head} tabIndex={-1}>Step 2 of 2: Your Sizing & Avatar Profile</h1><p className="muted">Used offline for fitting room, shoe size alerts, and seasonal outfit suggestions. A close guess is fine.</p><BodyProfile settings={settings} /><p className="muted fine">Your phone will ask before the camera or location is used. You can say no to location and pick shops yourself.</p></>}
        <div className="onb-act"><button className="btn main big" onClick={() => (step === 1 ? setStep(2) : done())}>{step === 1 ? 'Continue' : 'Save & Enter Aisle Scanner'}<ArrowRight size={20} /></button>
          {step === 1 && <button className="btn quiet" onClick={done}>Skip setup</button>}{step === 2 && <p className="muted fine mid">All measurements are saved 100% locally on this device. They never leave your phone.</p>}</div>
      </div>
    </main>
  );
}
