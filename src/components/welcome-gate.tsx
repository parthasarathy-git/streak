import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { finishWelcome, needsWelcome } from '@/lib/db';

type WelcomeValue = { welcoming: boolean; finish: () => void };

const WelcomeContext = createContext<WelcomeValue | null>(null);

/** Works out, before anything renders, whether this is a fresh install (the splash screen covers the wait). */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [welcoming, setWelcoming] = useState<boolean | null>(null);

  useEffect(() => {
    needsWelcome(db)
      .then(setWelcoming)
      .catch((e) => {
        console.warn('[welcome] check failed', e);
        setWelcoming(false);
      });
  }, [db]);

  if (welcoming === null) return null;

  const finish = () => {
    setWelcoming(false);
    finishWelcome(db).catch((e) => console.warn('[welcome] save failed', e));
  };
  return <WelcomeContext.Provider value={{ welcoming, finish }}>{children}</WelcomeContext.Provider>;
}

export function useWelcome(): WelcomeValue {
  const value = useContext(WelcomeContext);
  if (!value) throw new Error('useWelcome must be used inside <WelcomeGate>');
  return value;
}
