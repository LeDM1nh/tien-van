// App-wide state: Claude status, the vocabulary index and a toast helper.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { StatusResponse } from '../shared/api';
import { fetchStatus } from './lib/api';
import type { VocabEntry } from './lib/db';
import { listVocab } from './lib/vocab';

interface AppState {
  status: StatusResponse;
  vocab: VocabEntry[];
  vocabByTerm: Map<string, VocabEntry>;
  refreshVocab: () => Promise<void>;
  toast: (msg: string) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<StatusResponse>({ configured: false, model: null, provider: null });
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const refreshVocab = useCallback(async () => setVocab(await listVocab()), []);
  useEffect(() => {
    fetchStatus().then(setStatus);
    refreshVocab();
  }, [refreshVocab]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const vocabByTerm = useMemo(() => new Map(vocab.map((v) => [v.term, v])), [vocab]);
  const value = useMemo(() => ({ status, vocab, vocabByTerm, refreshVocab, toast }), [status, vocab, vocabByTerm, refreshVocab, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}
