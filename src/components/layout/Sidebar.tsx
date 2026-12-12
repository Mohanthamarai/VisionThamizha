import React from 'react';
import { 
  ShieldCheck, 
  History, 
  BookOpen, 
  BarChart2, 
  Settings 
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const navItems = [
    { id: 'verify', label: 'Verify', tamil: 'சரிபார்', icon: ShieldCheck },
    { id: 'history', label: 'History', tamil: 'வரலாறு', icon: History },
    { id: 'sources', label: 'Sources', tamil: 'மூலங்கள்', icon: BookOpen },
    { id: 'insights', label: 'Insights', tamil: 'கண்ணோட்டம்', icon: BarChart2 },
    { id: 'settings', label: 'Settings', tamil: 'அமைப்புகள்', icon: Settings },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 glass-sidebar h-screen sticky top-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)] z-30">
      <div className="p-6 flex items-center space-x-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
          <ShieldCheck className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-extrabold text-foreground tracking-tight text-lg leading-none">VISION THAMIZH</h1>
          <span className="text-[10px] font-bold text-primary uppercase tracking-widest font-tamil">உண்மை அறிவோம்</span>
        </div>
      </div>
      
      <nav className="flex-1 px-4 space-y-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center space-x-4 px-4 py-3.5 rounded-xl transition-all duration-300 ${
              activeTab === item.id 
                ? 'bg-primary text-white shadow-md shadow-primary/25 scale-[1.02]' 
                : 'text-foreground/70 hover:bg-secondary hover:text-foreground hover:scale-[1.02]'
            }`}
          >
            <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-white' : 'text-foreground/50'}`} />
            <div className="flex flex-col items-start">
              <span className="font-semibold text-sm">{item.label}</span>
              <span className={`text-[10px] font-tamil font-medium ${activeTab === item.id ? 'text-white/80' : 'text-foreground/40'}`}>{item.tamil}</span>
            </div>
          </button>
        ))}
      </nav>

      <div className="p-6 border-t border-border/50">
        <div className="p-4 rounded-xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20">
          <h4 className="text-xs font-bold mb-1 text-foreground">AI Engine Active</h4>
          <p className="text-[10px] text-foreground/60 leading-relaxed">Processing multi-modal inputs in native Tamil.</p>
        </div>
      </div>
    </aside>
  );
}
