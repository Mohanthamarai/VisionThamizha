import React, { useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { VerifyPage } from './pages/VerifyPage';
import { HistoryPage } from './pages/HistoryPage';
import { SourcesPage } from './pages/SourcesPage';
import { InsightsPage } from './pages/InsightsPage';
import { SettingsPage } from './pages/SettingsPage';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [activeTab, setActiveTab] = useState('verify');

  return (
    <div className="flex h-screen bg-background text-foreground font-sans selection:bg-primary/30 relative overflow-hidden">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none bg-grid-pattern dark:bg-grid-pattern-dark z-0 opacity-40"></div>
      
      {/* Animated Blobs */}
      <div className="fixed top-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-primary-400/30 animated-blob mix-blend-multiply dark:mix-blend-screen"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-accent-400/30 animated-blob mix-blend-multiply dark:mix-blend-screen" style={{ animationDelay: '5s' }}></div>
      <div className="fixed top-[20%] left-[40%] w-[30vw] h-[30vw] rounded-full bg-success-400/20 animated-blob mix-blend-multiply dark:mix-blend-screen" style={{ animationDelay: '10s' }}></div>
      
      {/* Desktop Sidebar */}
      <div className="relative z-20">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 overflow-y-auto pb-20 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
            transition={{ duration: 0.3 }}
            className="min-h-full"
          >
            {activeTab === 'verify' && <VerifyPage />}
            {activeTab === 'history' && <HistoryPage />}
            {activeTab === 'sources' && <SourcesPage />}
            {activeTab === 'insights' && <InsightsPage />}
            {activeTab === 'settings' && <SettingsPage />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Navigation */}
      <div className="relative z-20">
        <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
    </div>
  );
}
