import React, { useState } from 'react';
import { Moon, Sun, Monitor, Globe, Bell, Shield, Key, Check } from 'lucide-react';

export function SettingsPage() {
  const [theme, setTheme] = useState('system');
  const [language, setLanguage] = useState('english');
  const [notifications, setNotifications] = useState(true);

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Settings & Preferences</h1>
        <p className="text-sm text-foreground/50 mt-1">Manage your account settings and application preferences.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Settings Navigation (Desktop) */}
        <div className="hidden md:flex flex-col space-y-1">
          <button className="flex items-center space-x-3 px-4 py-2.5 bg-primary/10 text-primary font-bold rounded-lg transition-colors">
            <Monitor className="w-4 h-4" />
            <span>Appearance</span>
          </button>
          <button className="flex items-center space-x-3 px-4 py-2.5 text-foreground/70 hover:bg-secondary rounded-lg font-medium transition-colors">
            <Globe className="w-4 h-4" />
            <span>Language & Region</span>
          </button>
          <button className="flex items-center space-x-3 px-4 py-2.5 text-foreground/70 hover:bg-secondary rounded-lg font-medium transition-colors">
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
          </button>
          <button className="flex items-center space-x-3 px-4 py-2.5 text-foreground/70 hover:bg-secondary rounded-lg font-medium transition-colors">
            <Shield className="w-4 h-4" />
            <span>Privacy & Security</span>
          </button>
          <button className="flex items-center space-x-3 px-4 py-2.5 text-foreground/70 hover:bg-secondary rounded-lg font-medium transition-colors">
            <Key className="w-4 h-4" />
            <span>API Access</span>
          </button>
        </div>

        {/* Settings Content */}
        <div className="md:col-span-3 space-y-8">
          
          {/* Appearance Section */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Appearance</h2>
              <p className="text-sm text-foreground/50">Customize how the application looks on your device.</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-4">Theme</h3>
              <div className="grid grid-cols-3 gap-4">
                <button 
                  onClick={() => setTheme('light')}
                  className={`flex flex-col items-center justify-center space-y-2 p-4 rounded-xl border-2 transition-all ${theme === 'light' ? 'border-primary bg-primary/5' : 'border-border hover:border-foreground/20'}`}
                >
                  <Sun className={`w-6 h-6 ${theme === 'light' ? 'text-primary' : 'text-foreground/60'}`} />
                  <span className={`text-sm font-semibold ${theme === 'light' ? 'text-primary' : 'text-foreground/80'}`}>Light</span>
                </button>
                <button 
                  onClick={() => setTheme('dark')}
                  className={`flex flex-col items-center justify-center space-y-2 p-4 rounded-xl border-2 transition-all ${theme === 'dark' ? 'border-primary bg-primary/5' : 'border-border hover:border-foreground/20'}`}
                >
                  <Moon className={`w-6 h-6 ${theme === 'dark' ? 'text-primary' : 'text-foreground/60'}`} />
                  <span className={`text-sm font-semibold ${theme === 'dark' ? 'text-primary' : 'text-foreground/80'}`}>Dark</span>
                </button>
                <button 
                  onClick={() => setTheme('system')}
                  className={`flex flex-col items-center justify-center space-y-2 p-4 rounded-xl border-2 transition-all ${theme === 'system' ? 'border-primary bg-primary/5' : 'border-border hover:border-foreground/20'}`}
                >
                  <Monitor className={`w-6 h-6 ${theme === 'system' ? 'text-primary' : 'text-foreground/60'}`} />
                  <span className={`text-sm font-semibold ${theme === 'system' ? 'text-primary' : 'text-foreground/80'}`}>System</span>
                </button>
              </div>
            </div>
          </section>

          {/* Language Section */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Language Preferences</h2>
              <p className="text-sm text-foreground/50">Choose your preferred language for the interface and analysis.</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <div className="space-y-3">
                <button 
                  onClick={() => setLanguage('english')}
                  className="w-full flex items-center justify-between p-4 rounded-xl border border-border hover:border-foreground/20 transition-all bg-secondary/30"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-xl">🇬🇧</span>
                    <span className="font-semibold text-sm">English</span>
                  </div>
                  {language === 'english' && <Check className="w-5 h-5 text-primary" />}
                </button>
                <button 
                  onClick={() => setLanguage('tamil')}
                  className="w-full flex items-center justify-between p-4 rounded-xl border border-border hover:border-foreground/20 transition-all bg-secondary/30"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-xl">🇮🇳</span>
                    <div className="flex flex-col items-start">
                      <span className="font-semibold text-sm">Tamil (தமிழ்)</span>
                      <span className="text-xs text-foreground/50 font-tamil">பகுப்பாய்வு மற்றும் இடைமுகம்</span>
                    </div>
                  </div>
                  {language === 'tamil' && <Check className="w-5 h-5 text-primary" />}
                </button>
              </div>
              <p className="text-xs text-foreground/50 mt-4">
                Note: AI Verification currently supports Tamil, English, and Tanglish out-of-the-box regardless of UI language.
              </p>
            </div>
          </section>

          {/* Notifications Section */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Notifications</h2>
              <p className="text-sm text-foreground/50">Manage alerts and daily digest settings.</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-sm">Alerts for Tracked Topics</h3>
                  <p className="text-xs text-foreground/50 mt-1">Get notified when new misinformation emerges for topics you follow.</p>
                </div>
                <button 
                  onClick={() => setNotifications(!notifications)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ease-in-out ${notifications ? 'bg-primary' : 'bg-secondary'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-300 ease-in-out ${notifications ? 'translate-x-6' : 'translate-x-0'}`}></div>
                </button>
              </div>
            </div>
          </section>

          <div className="pt-6 border-t border-border/50">
            <button className="text-danger-500 font-semibold text-sm hover:underline">
              Clear History & Data
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
