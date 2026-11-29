import { ShieldCheck, BarChart3, ArrowUpRight, Home } from 'lucide-react';
import { AskITLogo } from './AskITLogo';

export type AppView = 'landing' | 'survey' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

export function Navbar({ activeView, onNavigate }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-[#082a1c]/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="group flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#082a1c]"
        >
          <AskITLogo className="h-9 w-9 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3" />
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-[#082a1c]">
              AskIT
            </span>
            <span className="block whitespace-nowrap font-mono text-[10px] uppercase tracking-wider text-[#082a1c]/60">
              AI &amp; Privacy
            </span>
          </div>
        </button>

        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Primary">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className={`min-h-[44px] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:scale-[0.97] ${
              activeView === 'landing'
                ? 'bg-[#082a1c] text-white shadow-sm'
                : 'text-[#082a1c]/80 hover:bg-[#082a1c]/8'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('survey')}
            className={`min-h-[44px] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:scale-[0.97] ${
              activeView === 'survey'
                ? 'bg-[#082a1c] text-white shadow-sm'
                : 'text-[#082a1c]/80 hover:bg-[#082a1c]/8'
            }`}
          >
            <span>Survey</span>
            {activeView !== 'survey' && <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`min-h-[44px] inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] ${
              activeView === 'admin'
                ? 'bg-[#082a1c] text-[#cdff8c] shadow-sm'
                : 'border border-[#082a1c]/15 bg-white text-[#082a1c] hover:border-[#082a1c]/35 hover:bg-[#eef3ec]'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Owner Console</span>
            <ShieldCheck className="h-3.5 w-3.5 opacity-70" />
          </button>
        </nav>
      </div>
    </header>
  );
}
