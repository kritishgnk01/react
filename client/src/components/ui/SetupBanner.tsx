import { AlertCircle, Database } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function SetupBanner() {
  const { health } = useAuth();
  if (!health || health.database.connected) return null;

  return (
    <div className="relative z-40 border-b border-amber-200 bg-amber-50/95 px-4 py-2.5 text-sm text-amber-950 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Database className="h-4 w-4 shrink-0 text-amber-700" />
          <p className="font-medium">
            <span className="font-bold">MongoDB setup pending:</span>{' '}
            {health.database.configured
              ? `Could not connect (${health.database.lastError || 'check MONGODB_URI'}).`
              : 'Paste your fresh MONGODB_URI into the root .env file and restart the server to activate live persistence.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900">
          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
          3D UI Preview Active
        </span>
      </div>
    </div>
  );
}
