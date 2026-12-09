import React, { createContext, useContext, useEffect, useState } from 'react';

export interface CalledBannerEvent {
  ticketNumber: string;
  counterName: string;
  location?: string;
  recall?: boolean;
  timestamp: string;
}

interface QueueStreamContextValue {
  streamConnected: boolean;
  version: number;
  lastCalled: CalledBannerEvent | null;
}

const QueueStreamContext = createContext<QueueStreamContextValue>({
  streamConnected: false,
  version: 0,
  lastCalled: null,
});

export function QueueStreamProvider({ children }: { children: React.ReactNode }) {
  const [streamConnected, setStreamConnected] = useState(false);
  const [version, setVersion] = useState(0);
  const [lastCalled, setLastCalled] = useState<CalledBannerEvent | null>(null);

  useEffect(() => {
    const source = new EventSource('/api/queue/stream');

    const bump = () => setVersion((v) => v + 1);

    source.addEventListener('connected', () => {
      setStreamConnected(true);
    });

    source.addEventListener('queue:updated', bump);
    source.addEventListener('appointment:updated', bump);
    source.addEventListener('counter:updated', bump);

    source.addEventListener('ticket:called', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as CalledBannerEvent;
        setLastCalled(data);
      } catch {
        // ignore parse errors
      }
      bump();
    });

    source.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      source.close();
    };
  }, []);

  return (
    <QueueStreamContext.Provider value={{ streamConnected, version, lastCalled }}>
      {children}
    </QueueStreamContext.Provider>
  );
}

export function useQueueStream() {
  return useContext(QueueStreamContext);
}
