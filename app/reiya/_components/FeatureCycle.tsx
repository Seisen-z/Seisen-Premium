'use client';

import { useEffect, useState } from 'react';
import { Cloud, HardDrive, History, Users } from 'lucide-react';

const FEATURES = [
  { Icon: Users, title: 'Unlimited accounts', text: 'Keep as many Roblox accounts as you like in one place. Pro stops at 50.' },
  { Icon: Cloud, title: 'Cloud everything', text: 'Your accounts, games and settings are encrypted on your PC, then backed up to the cloud.' },
  { Icon: HardDrive, title: 'Restore anywhere', text: 'New PC? Activate your key and restore everything in a click. One key works on up to three computers.' },
  { Icon: History, title: 'Five restore points', text: 'Reiya keeps your five latest backups, so you can roll back if something goes wrong.' },
];

/** The Business feature list: one item is highlighted at a time, like a slow carousel. */
export default function FeatureCycle() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActive(i => (i + 1) % FEATURES.length), 4500);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <ul className="space-y-1" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {FEATURES.map(({ Icon, title, text }, i) => {
        const on = i === active;
        return (
          <li key={title}>
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={on}
              className={'relative w-full border-l py-3 pr-2 pl-5 text-left transition-colors duration-500 ' +
                (on ? 'border-teal-300' : 'border-white/10 hover:border-white/30')}
            >
              <span className={'flex items-center gap-2.5 text-lg font-semibold transition-colors duration-500 ' + (on ? 'text-white' : 'text-white/35')}>
                <Icon size={18} aria-hidden="true" className={on ? 'text-teal-300' : ''} /> {title}
              </span>
              <span className={'mt-1 block text-sm leading-relaxed transition-colors duration-500 ' + (on ? 'text-white/75' : 'text-white/30')}>
                {text}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
