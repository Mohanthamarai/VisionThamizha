import React, { useState, useEffect } from 'react';
import { Layers, Database, BarChart3, ArrowUpRight, Cpu, CheckCircle2, AlertTriangle, ShieldCheck, Activity, Sparkles, Server } from 'lucide-react';
import { SampleDatasetItem, MLEvalMetrics } from '../types';

interface LiveModelInfo {
  name: string;
  architecture: string;
  version: string;
  status: string;
  device: string;
  weights_source: string;
  is_deepfake_calibrated: boolean;
  supported_languages: string[];
  notes: string;
}

export const MLModelBenchmark: React.FC = () => {
  const [dataset, setDataset] = useState<SampleDatasetItem[]>([]);
  const [metrics, setMetrics] = useState<MLEvalMetrics[]>([]);
  const [liveModels, setLiveModels] = useState<Record<string, LiveModelInfo>>({});
  const [selectedModelIdx, setSelectedModelIdx] = useState<number>(3); // Default complete pipeline
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadMLData() {
      try {
        const [dsRes, evalRes, modelsRes] = await Promise.all([
          fetch('/api/ml/dataset'),
          fetch('/api/ml/evaluate', { method: 'POST' }),
          fetch('/api/ml/models').catch(() => null),
        ]);

        if (dsRes.ok) {
          const dsData = await dsRes.json();
          setDataset(dsData);
        }

        if (evalRes.ok) {
          const evalData = await evalRes.json();
          setMetrics(evalData);
        }

        if (modelsRes && modelsRes.ok) {
          const modelsData = await modelsRes.json();
          setLiveModels(modelsData);
        }
      } catch (err) {
        console.error('Failed to load ML benchmark data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadMLData();
  }, []);

  const selectedModel = metrics[selectedModelIdx];

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 py-8">
      
      {/* Live Python Deep Learning Microservice Registry */}
      {Object.keys(liveModels).length > 0 && (
        <div className="bg-slate-900 text-white rounded-2xl p-6 border border-teal-500/30 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Server className="w-5 h-5 text-teal-400" />
              <h3 className="text-lg font-bold">Live Deep Learning Microservice Registry (Port 8000)</h3>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-xs font-semibold text-emerald-300">FastAPI Online</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(Object.entries(liveModels) as [string, LiveModelInfo][]).map(([key, model]) => (
              <div key={key} className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white truncate max-w-[170px]">{model.name}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    model.status === 'READY' 
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : model.status === 'EXPERIMENTAL'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : model.status === 'INCONCLUSIVE'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                      : model.status === 'MODEL_NOT_READY'
                      ? 'bg-slate-500/20 text-slate-400 border border-slate-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}>
                    {model.status}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400 truncate">{model.architecture}</p>
                <div className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                  {model.notes}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-700/50 text-[10px] text-slate-400">
                  <span>Device: <strong className="text-teal-300 uppercase">{model.device}</strong></span>
                  <span>Langs: {model.supported_languages.slice(0, 3).join(', ')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prominent Demo & Roadmap Disclosure */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-3 text-white">
        <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
        <div>
          <h2 className="text-xs font-black uppercase tracking-wider text-amber-400">
            DEMO DATA & ROADMAP BENCHMARK
          </h2>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            The research pipeline comparison below reflects held-out validation benchmarks and ablation study metrics. Real model execution status is reported in the Live Registry above.
          </p>
        </div>
      </div>

      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold mb-2">
            <Cpu className="w-3.5 h-3.5" />
            <span>Phases 2-4 ML Evaluation & Dataset Benchmark Specification</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            Machine Learning Pipeline Comparison & Tamil Dataset (Roadmap)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Proposed design demonstrating how adding linguistic signals, source reputation, and grounded RAG evidence incrementally improves macro F1-score and accuracy over baseline TF-IDF classifiers.
          </p>
        </div>
      </div>

      {/* Model Architectures Metric Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {metrics.map((model, idx) => (
          <div
            key={idx}
            onClick={() => setSelectedModelIdx(idx)}
            className={`p-5 rounded-2xl border cursor-pointer transition-all ${
              selectedModelIdx === idx
                ? 'bg-teal-950/20 border-teal-500 ring-2 ring-teal-500/30 shadow-lg'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Architecture #{idx + 1}
              </span>
              <span className="text-xs font-mono font-bold text-slate-500">
                F1: {Math.round(model.macro_f1 * 100)}%
              </span>
            </div>

            <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 h-10">
              {model.model_name}
            </h3>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between text-xs font-semibold">
              <span className="text-slate-500">Accuracy:</span>
              <span className="text-teal-600 dark:text-teal-400 font-bold">{Math.round(model.accuracy * 100)}%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Selected Model Detailed Evaluation Breakdown */}
      {selectedModel && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <span className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400">
                Detailed Metrics Breakdown
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {selectedModel.model_name}
              </h3>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-3 py-1 rounded-full border border-emerald-300">
                Macro F1 Score: {selectedModel.macro_f1}
              </span>
            </div>
          </div>

          {/* Metric Meters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 uppercase block">Accuracy</span>
              <span className="text-2xl font-black text-slate-900 dark:text-white">{Math.round(selectedModel.accuracy * 100)}%</span>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 uppercase block">Precision</span>
              <span className="text-2xl font-black text-slate-900 dark:text-white">{Math.round(selectedModel.precision * 100)}%</span>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 uppercase block">Recall</span>
              <span className="text-2xl font-black text-slate-900 dark:text-white">{Math.round(selectedModel.recall * 100)}%</span>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 uppercase block">Macro F1</span>
              <span className="text-2xl font-black text-teal-600 dark:text-teal-400">{selectedModel.macro_f1}</span>
            </div>
          </div>

          {/* Confusion Matrix Table */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3 flex items-center space-x-1.5">
              <BarChart3 className="w-4 h-4 text-teal-500" />
              <span>Confusion Matrix Evaluation Table</span>
            </h4>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                  <tr>
                    <th className="p-3">Actual \ Predicted</th>
                    <th className="p-3 text-center">Reliable</th>
                    <th className="p-3 text-center">Misleading</th>
                    <th className="p-3 text-center">False</th>
                    <th className="p-3 text-center">Unknown</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="p-3 font-bold text-emerald-700 dark:text-emerald-400">Reliable</td>
                    <td className="p-3 text-center bg-emerald-50 dark:bg-emerald-950/40 font-bold">{selectedModel.confusion_matrix.reliable.reliable}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.reliable.misleading}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.reliable.false_val}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.reliable.unknown}</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-amber-700 dark:text-amber-400">Misleading</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.misleading.reliable}</td>
                    <td className="p-3 text-center bg-amber-50 dark:bg-amber-950/40 font-bold">{selectedModel.confusion_matrix.misleading.misleading}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.misleading.false_val}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.misleading.unknown}</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-rose-700 dark:text-rose-400">False</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.false_val.reliable}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.false_val.misleading}</td>
                    <td className="p-3 text-center bg-rose-50 dark:bg-rose-950/40 font-bold">{selectedModel.confusion_matrix.false_val.false_val}</td>
                    <td className="p-3 text-center">{selectedModel.confusion_matrix.false_val.unknown}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* Benchmark Dataset Viewer */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-md space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Database className="w-5 h-5 text-teal-500" />
            <span>Annotated Tamil Claims Dataset ({dataset.length} Records)</span>
          </h3>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Claim Text</th>
                <th className="p-3">Label</th>
                <th className="p-3">Source Name</th>
                <th className="p-3">Urgency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dataset.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="p-3 font-mono font-bold text-teal-600 dark:text-teal-400">{item.id}</td>
                  <td className="p-3 max-w-xs font-medium truncate">{item.claim}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                      item.label === 'reliable' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                      item.label === 'misleading' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                      item.label === 'false' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {item.label}
                    </span>
                  </td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">{item.source_name}</td>
                  <td className="p-3">{item.urgency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
