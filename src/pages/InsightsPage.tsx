import React from 'react';
import { BarChart3, TrendingUp, AlertTriangle, Globe, Activity, AlertCircle } from 'lucide-react';

export function InsightsPage() {
  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full">
      {/* Prominent Demo Data Banner */}
      <div className="mb-8 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-3">
        <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
        <div>
          <h2 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
            DEMO DATA — NOT LIVE (Platform Analytics Prototype)
          </h2>
          <p className="text-xs text-foreground/70 mt-0.5 leading-relaxed">
            The aggregated metrics below represent illustrative prototype data for the Phase 2 reporting dashboard. Live aggregated telemetry will be connected in Phase 2 when permanent persistence is deployed.
          </p>
        </div>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Platform Insights</h1>
        <p className="text-sm text-foreground/50 mt-1">Aggregated analytics for misinformation trends (Demonstrative).</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 opacity-90">
        <StatCard title="Total Analyzed" value="1,247" icon={Activity} />
        <StatCard title="High Risk" value="432" icon={AlertTriangle} color="text-danger-500" />
        <StatCard title="Moderate Risk" value="614" icon={TrendingUp} color="text-warning-500" />
        <StatCard title="Low Risk" value="201" icon={Globe} color="text-success-500" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 opacity-90">
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-6 flex items-center space-x-2">
            <BarChart3 className="w-4 h-4" />
            <span>Risk Distribution (Demo)</span>
          </h3>
          <div className="space-y-4">
            <ProgressBar label="High Risk Claims" value={34} color="bg-danger-500" />
            <ProgressBar label="Moderate Risk" value={49} color="bg-warning-500" />
            <ProgressBar label="Low Risk (Credible)" value={16} color="bg-success-500" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-6 flex items-center space-x-2">
            <Activity className="w-4 h-4" />
            <span>Top Suspicious Signals (Demo)</span>
          </h3>
          <div className="space-y-4">
            <ProgressBar label="Sensational Language" value={82} color="bg-primary" />
            <ProgressBar label="Unreliable Source" value={65} color="bg-primary" />
            <ProgressBar label="Lack of Evidence" value={54} color="bg-primary" />
            <ProgressBar label="Emotional Urgency" value={41} color="bg-primary" />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color = "text-foreground" }: any) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
      <div className="flex items-center space-x-2 mb-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <h3 className="text-xs font-bold text-foreground/50 uppercase">{title}</h3>
      </div>
      <p className="text-2xl font-black">{value}</p>
    </div>
  );
}

function ProgressBar({ label, value, color }: any) {
  return (
    <div>
      <div className="flex justify-between text-xs font-bold mb-1">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${value}%` }}></div>
      </div>
    </div>
  );
}
