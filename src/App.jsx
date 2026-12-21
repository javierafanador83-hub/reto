import React, { useEffect, useState, useCallback } from 'react';
import { Swords, Wallet, Sparkles, Settings, Plus } from 'lucide-react';
import { api } from './api.js';
import AuthScreen from './components/AuthScreen.jsx';
import LobbyScreen from './components/LobbyScreen.jsx';
import ArenaTab from './components/ArenaTab.jsx';
import FinanceTab from './components/FinanceTab.jsx';
import StrategiesTab from './components/StrategiesTab.jsx';
import DuelSettingsTab from './components/DuelSettingsTab.jsx';
import TransactionModal from './components/TransactionModal.jsx';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [duel, setDuel] = useState(null);
  const [finance, setFinance] = useState(null);
  const [tab, setTab] = useState('arena'); // 'arena' | 'finance' | 'strategies' | 'settings'
  const [modalState, setModalState] = useState({ open: false, type: 'extra' });

  const refreshAll = useCallback(async () => {
    try {
      const [duelRes, finRes] = await Promise.all([
        api.getActiveDuel(),
        api.getFinanceSummary(),
      ]);
      setDuel(duelRes.duel);
      setFinance(finRes);
    } catch {
      // session may have expired
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.me();
        setUser(res.user);
        setDuel(res.duel);
        if (res.user) {
          const finRes = await api.getFinanceSummary();
          setFinance(finRes);
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  // Live updates: Supabase periodic refresh or local SSE stream
  useEffect(() => {
    if (!user || !duel) return;
    return api.subscribeDuelUpdates(refreshAll);
  }, [user?.id, duel?.id, refreshAll]);

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setDuel(null);
    setFinance(null);
    setTab('arena');
  }

  function handleAuthenticated(nextUser, nextDuel) {
    setUser(nextUser);
    setDuel(nextDuel);
    api.getFinanceSummary().then(setFinance).catch(() => {});
  }

  function handleDuelReady(nextDuel) {
    setDuel(nextDuel);
    refreshAll();
  }

  if (booting) {
    return (
      <div className="min-h-screen noir-grid flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="inline-block px-3 py-1 rounded-lg bg-white text-black font-mono font-black text-sm animate-pulse">
            VS 2027
          </div>
          <div className="text-xs font-mono text-neutral-500">Cargando arena...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  if (!duel) {
    return <LobbyScreen user={user} onDuelReady={handleDuelReady} onLogout={handleLogout} />;
  }

  const navItems = [
    { id: 'arena', label: 'Arena VS', icon: Swords },
    { id: 'finance', label: 'Finanzas', icon: Wallet },
    { id: 'strategies', label: 'Estrategias', icon: Sparkles },
    { id: 'settings', label: 'Duelo', icon: Settings },
  ];

  return (
    <div className="min-h-screen noir-grid pb-24 sm:pb-12">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#050505]/90 backdrop-blur-md border-b border-neutral-800/90">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-white text-black font-mono font-black text-xs shrink-0">
              VS 27
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{duel.title}</div>
              <div className="text-[11px] font-mono text-neutral-500 truncate">
                {user.dailyMantra || `@${user.username}`}
              </div>
            </div>
          </div>

          {/* Desktop Tabs */}
          <nav className="hidden sm:flex items-center gap-1 bg-neutral-950 border border-neutral-800 p-1 rounded-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    active ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Quick + Button */}
          <button
            onClick={() => setModalState({ open: true, type: 'extra' })}
            className="inline-flex items-center gap-1.5 bg-[#00F0FF] hover:bg-[#3bf3ff] text-black font-extrabold text-xs px-3 py-2 rounded-xl transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Registrar</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-6">
        {tab === 'arena' && (
          <ArenaTab
            duel={duel}
            finance={finance}
            onOpenModal={(type) => setModalState({ open: true, type })}
            onGoToTab={setTab}
          />
        )}
        {tab === 'finance' && (
          <FinanceTab
            finance={finance}
            currencySymbol={duel.currencySymbol}
            onOpenModal={(type) => setModalState({ open: true, type })}
            onRefresh={refreshAll}
          />
        )}
        {tab === 'strategies' && (
          <StrategiesTab
            duel={duel}
            onOpenModal={(type) => setModalState({ open: true, type })}
            onDuelUpdated={setDuel}
          />
        )}
        {tab === 'settings' && (
          <DuelSettingsTab
            user={user}
            duel={duel}
            onUserUpdated={setUser}
            onDuelUpdated={setDuel}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#050505]/95 backdrop-blur-md border-t border-neutral-800 px-2 py-2">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`py-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition cursor-pointer ${
                  active ? 'bg-white text-black' : 'text-neutral-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Universal Transaction Modal */}
      <TransactionModal
        open={modalState.open}
        initialType={modalState.type}
        currencySymbol={duel.currencySymbol}
        onClose={() => setModalState((s) => ({ ...s, open: false }))}
        onSaved={refreshAll}
      />
    </div>
  );
}
