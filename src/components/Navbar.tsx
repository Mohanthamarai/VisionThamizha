import React from 'react';
import { ShieldCheck, Mic, MessageSquare, Chrome, Cpu } from 'lucide-react';

interface NavbarProps {
  activeTab: 'verify' | 'apps' | 'extension' | 'developer';
  setActiveTab: (tab: 'verify' | 'apps' | 'extension' | 'developer') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  return (
    <header className="bg-slate-950 text-white border-b border-slate-800/80 sticky top-0 z-50 shadow-xl backdrop-blur-md bg-slate-950/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between py-4 sm:py-0 sm:h-16 gap-4 sm:gap-0">
          
          {/* Brand & Logo */}
          <div
            className="flex items-center space-x-3 cursor-pointer group"
            onClick={() => setActiveTab('verify')}
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-500 via-emerald-500 to-cyan-400 p-0.5 shadow-lg shadow-teal-500/20 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-teal-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-slate-100 to-teal-300 bg-clip-text text-transparent">
                  VISION THAMIZHA
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded-full">
                  TAMIL AI
                </span>
              </div>
              <p className="text-[11px] text-teal-400 font-medium hidden sm:block">
                உண்மை தெரிந்து பகிருங்கள்
              </p>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-wrap justify-center gap-2 sm:gap-0 sm:space-x-2 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('verify')}
              className={`flex items-center justify-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-1 sm:flex-none min-w-[100px] ${
                activeTab === 'verify'
                  ? 'bg-teal-600/30 text-teal-300 border border-teal-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Mic className="w-4 h-4 text-teal-400" />
              <span>சரிபார்க்க</span>
            </button>

            <button
              onClick={() => setActiveTab('apps')}
              className={`flex items-center justify-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-1 sm:flex-none min-w-[100px] ${
                activeTab === 'apps'
                  ? 'bg-teal-600/30 text-teal-300 border border-teal-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">WhatsApp & Apps</span>
              <span className="sm:hidden">Apps</span>
            </button>

            <button
              onClick={() => setActiveTab('extension')}
              className={`flex items-center justify-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-1 sm:flex-none min-w-[100px] ${
                activeTab === 'extension'
                  ? 'bg-teal-600/30 text-teal-300 border border-teal-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Chrome className="w-4 h-4 text-cyan-400" />
              <span className="hidden md:inline">Browser Extension</span>
              <span className="md:hidden">Extension</span>
            </button>

            <button
              onClick={() => setActiveTab('developer')}
              className={`flex items-center justify-center space-x-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-1 sm:flex-none min-w-[100px] ${
                activeTab === 'developer'
                  ? 'bg-purple-600/30 text-purple-300 border border-purple-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Cpu className="w-4 h-4 text-purple-400" />
              <span className="hidden lg:inline">Developer / Research</span>
              <span className="lg:hidden">Research</span>
            </button>
          </nav>

        </div>
      </div>
    </header>
  );
};

