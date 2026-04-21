import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity, LayoutGrid, ChevronDown, HardDrive,
  BarChart2, Table2, Play, Layers
} from 'lucide-react';

import InputPanel from './components/InputPanel';
import DiskAnimation from './components/DiskAnimation';
import { TraversalLineChart, SeekTimeBarChart } from './components/Charts';
import MetricsPanel from './components/MetricsPanel';
import StepTable from './components/StepTable';
import ExportPanel from './components/ExportPanel';
import { runAllAlgorithms, ALGO_COLORS } from './algorithms';

const TABS = [
  { id: 'animations', label: 'Animations', icon: Play },
  { id: 'charts',    label: 'Charts',     icon: BarChart2 },
  { id: 'metrics',   label: 'Metrics',    icon: Activity },
  { id: 'steps',     label: 'Step Table', icon: Table2 },
];

function Header() {
  return (
    <header className="relative border-b border-slate-800/60 bg-dark-800/80 backdrop-blur-xl sticky top-0 z-50">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-neon-cyan-faint border border-neon-cyan/30 flex items-center justify-center">
            <HardDrive size={15} className="text-neon-cyan" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-sm font-bold text-white tracking-tight">DiskOS</span>
            <span className="text-[9px] text-slate-500 tracking-widest uppercase">Scheduling Simulator</span>
          </div>
        </div>

        {/* Decorative scanline */}
        <div className="flex items-center gap-1 ml-6 hidden sm:flex">
          {['FCFS','SSTF','SCAN','C-SCAN','LOOK','C-LOOK'].map(a => (
            <span
              key={a}
              className="text-[9px] font-mono px-1.5 py-0.5 rounded border opacity-60"
              style={{ color: ALGO_COLORS[a], borderColor: `${ALGO_COLORS[a]}44`, background: `${ALGO_COLORS[a]}0d` }}
            >
              {a}
            </span>
          ))}
        </div>

        {/* Status */}
        <div className="hidden md:flex items-center gap-2 ml-auto text-xs text-slate-500">
          <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />
          System Online
        </div>
      </div>
    </header>
  );
}

function TabBar({ active, onChange }) {
  return (
    <div className="flex gap-1 p-1 rounded-xl bg-dark-700/70 border border-slate-800 w-fit">
      {TABS.map(tab => {
        const Icon = tab.icon;
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
              isActive
                ? 'bg-neon-cyan text-dark-900 shadow-[0_0_12px_rgba(0,245,255,0.3)]'
                : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'
            }`}
          >
            <Icon size={13} />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function App() {
  const [results, setResults] = useState(null);
  const [config, setConfig] = useState(null);
  const [activeTab, setActiveTab] = useState('animations');
  const [compareMode, setCompareMode] = useState(false);
  const [activeAlgos, setActiveAlgos] = useState(new Set(Object.keys(ALGO_COLORS)));

  const handleSimulate = useCallback(({ requests, head, maxTrack, direction, activeAlgos: algSet }) => {
    const all = runAllAlgorithms(requests, head, maxTrack, direction);
    setResults(all);
    setConfig({ requests, head, maxTrack, direction });
    setActiveAlgos(algSet);
    setActiveTab('animations');
    // Scroll to results
    setTimeout(() => {
      document.getElementById('results-root')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, []);

  const algos = results ? Object.keys(results).filter(a => activeAlgos.has(a)) : [];

  return (
    <div className="min-h-screen grid-bg">
      {/* Scan line overlay */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="scan-overlay w-full absolute" />
      </div>

      <Header />

      <main className="relative max-w-screen-2xl mx-auto px-4 sm:px-6 py-8 z-10">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
            Disk Scheduling{' '}
            <span className="text-neon-cyan glow-cyan">Simulator</span>
          </h1>
          <p className="text-slate-500 text-sm max-w-lg mx-auto">
            Visualize & compare 6 disk scheduling algorithms with real-time animations, step-by-step traces, and performance metrics.
          </p>
        </motion.div>

        {/* Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-6">
          {/* Left: Input Panel */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="xl:sticky xl:top-20 xl:self-start"
          >
            <InputPanel onSimulate={handleSimulate} />
          </motion.div>

          {/* Right: Results */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            id="results-root"
          >
            {!results ? (
              <EmptyState />
            ) : (
              <div className="flex flex-col gap-6">
                {/* Toolbar */}
                <div className="flex items-center gap-4 flex-wrap">
                  <TabBar active={activeTab} onChange={setActiveTab} />
                  <button
                    id="btn-compare-mode"
                    onClick={() => setCompareMode(p => !p)}
                    className={`neon-btn py-2 px-4 text-xs flex items-center gap-2 ${
                      compareMode ? 'btn-cyan' : 'btn-purple'
                    }`}
                  >
                    <Layers size={13} />
                    {compareMode ? 'Grid View ON' : 'Grid View'}
                  </button>
                  <div className="ml-auto">
                    <ExportPanel results={results} activeAlgos={activeAlgos} config={config} />
                  </div>
                </div>

                {/* Config summary */}
                <div className="flex flex-wrap gap-2 items-center">
                  <ConfigBadge label="Requests" value={config.requests.join(', ')} />
                  <ConfigBadge label="Head" value={config.head} />
                  <ConfigBadge label="Max Track" value={config.maxTrack} />
                  <ConfigBadge label="Direction" value={config.direction === 'right' ? '→ Right' : '← Left'} />
                </div>

                {/* Tab Content */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    {activeTab === 'animations' && (
                      <div className={`grid gap-6 ${compareMode && algos.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
                        {algos.map(algo => (
                          <div key={algo} className="glass-card p-5 flex flex-col gap-4">
                            <AlgoHeader algo={algo} result={results[algo]} />
                            <DiskAnimation
                              result={results[algo]}
                              algo={algo}
                              maxTrack={config.maxTrack}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {activeTab === 'charts' && (
                      <div className="flex flex-col gap-6">
                        <div className="glass-card p-6">
                          <TraversalLineChart results={results} activeAlgos={activeAlgos} />
                        </div>
                        <div className="glass-card p-6">
                          <SeekTimeBarChart results={results} activeAlgos={activeAlgos} />
                        </div>
                      </div>
                    )}

                    {activeTab === 'metrics' && (
                      <MetricsPanel results={results} activeAlgos={activeAlgos} />
                    )}

                    {activeTab === 'steps' && (
                      <StepTable results={results} activeAlgos={activeAlgos} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/40 mt-16 py-6 text-center text-xs text-slate-700">
        DiskOS Simulator · Built with React, Chart.js & Framer Motion · Dark Mode Futuristic OS Interface
      </footer>
    </div>
  );
}

function AlgoHeader({ algo, result }) {
  const color = ALGO_COLORS[algo];
  return (
    <div className="flex items-center gap-3">
      <span
        className="w-3 h-3 rounded-full shrink-0"
        style={{ background: color, boxShadow: `0 0 8px ${color}` }}
      />
      <span className="font-bold font-mono text-base" style={{ color }}>{algo}</span>
      <span className="text-xs text-slate-500 ml-1">
        {result.totalMovement} cylinders · {result.steps.length} steps
      </span>
    </div>
  );
}

function ConfigBadge({ label, value }) {
  return (
    <div className="flex items-center gap-2 bg-dark-700 border border-slate-800 rounded-lg px-3 py-1.5">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-xs font-mono text-neon-cyan font-bold">{value}</span>
    </div>
  );
}

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-card p-16 flex flex-col items-center gap-6 text-center min-h-[400px] justify-center"
    >
      <div className="relative">
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{
            background: 'radial-gradient(circle, rgba(0,245,255,0.12) 0%, transparent 70%)',
            border: '1px solid rgba(0,245,255,0.2)',
            boxShadow: '0 0 40px rgba(0,245,255,0.08)',
          }}
        >
          <HardDrive size={36} className="text-neon-cyan opacity-70" />
        </div>
        <div
          className="absolute inset-0 rounded-full border border-neon-cyan/10 scale-125 animate-ping"
          style={{ animationDuration: '3s' }}
        />
      </div>
      <div>
        <h2 className="text-xl font-bold text-white mb-2">Ready to Simulate</h2>
        <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
          Configure your disk parameters in the control panel on the left and click <span className="text-neon-cyan font-semibold">Run Simulation</span> to visualize all algorithms.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3 w-full max-w-sm mt-4">
        {Object.entries(ALGO_COLORS).map(([algo, color]) => (
          <div
            key={algo}
            className="text-xs font-mono py-2 px-3 rounded-lg text-center"
            style={{
              background: `${color}0d`,
              border: `1px solid ${color}22`,
              color: `${color}bb`,
            }}
          >
            {algo}
          </div>
        ))}
      </div>
    </motion.div>
  );
}
