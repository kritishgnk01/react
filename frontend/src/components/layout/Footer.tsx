import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-slate-200/90 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 pb-24 pt-10 sm:flex-row sm:items-center sm:px-6 sm:pb-20 lg:px-8">
        <div>
          <div className="flex items-center gap-2 text-slate-900">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="font-extrabold tracking-tight">QueueWise</span>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Smart virtual queuing, dynamic wait prediction, and effortless appointment scheduling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-slate-700">
          <Link to="/track" className="hover:text-blue-700">
            Track Status
          </Link>
          <Link to="/display" className="hover:text-blue-700">
            Lobby Display
          </Link>
          <Link to="/login" className="hover:text-blue-700">
            User Login
          </Link>
          <Link to="/admin/login" className="hover:text-blue-700">
            Admin Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
