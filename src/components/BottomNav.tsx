import React, { useState } from 'react';
import { CheckSquare, FileText, BarChart2, Tv, Users, Sliders, LayoutDashboard, MoreHorizontal } from 'lucide-react';
import { isChromebook } from '../lib/pwa';

export type TabType = 'visao_geral' | 'chamada' | 'notas' | 'relatorios' | 'telao' | 'docentes' | 'ajustes';

interface BottomNavProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const [maisOpen, setMaisOpen] = useState(false);
  const chromeBook = isChromebook();

  const tabs = [
    { id: 'visao_geral' as TabType, label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'chamada' as TabType, label: 'Chamada', icon: CheckSquare },
    { id: 'relatorios' as TabType, label: 'Relatórios', icon: BarChart2 },
    { id: 'telao' as TabType, label: 'Telão/QR', icon: Tv },
  ];

  const maisItems = [
    { id: 'notas' as TabType, label: 'Notas', icon: FileText },
    { id: 'docentes' as TabType, label: 'Docentes', icon: Users },
    { id: 'ajustes' as TabType, label: 'Ajustes', icon: Sliders },
  ];

  const isMaisActive = maisItems.some(i => i.id === activeTab);

  return (
    <>
      {/* Mobile Bottom Bar (max 5 visible items) */}
      {!chromeBook && (
        <nav aria-label="Navegação Principal" className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-bg-header)]/95 backdrop-blur-md border-t border-white/10 z-40 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-2xl">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setMaisOpen(false);
                  onSelectTab(tab.id);
                }}
                className={`flex-1 min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all ${
                  isActive
                    ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold shadow-md shadow-[var(--color-primary)]/20'
                    : 'text-[#8CA0BD] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 mb-1" />
                <span className="text-[10px] tracking-tight truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}

          {/* Mais Button */}
          <div className="relative flex-1">
            <button
              onClick={() => setMaisOpen(!maisOpen)}
              className={`w-full min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all ${
                isMaisActive || maisOpen
                  ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold shadow-md shadow-[var(--color-primary)]/20'
                  : 'text-[#8CA0BD] hover:text-white'
              }`}
            >
              <MoreHorizontal className="w-5 h-5 mb-1" />
              <span className="text-[10px] tracking-tight truncate max-w-full">Mais</span>
            </button>

            {/* Mais Popup Menu */}
            {maisOpen && (
              <div className="absolute bottom-full right-0 mb-3 w-48 bg-[#0F1B33] border border-white/15 rounded-2xl shadow-2xl z-50 p-2 space-y-1">
                <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider px-3 py-1">
                  Mais Opções
                </div>
                {maisItems.map((item) => {
                  const ItemIcon = item.icon;
                  const isItemActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setMaisOpen(false);
                        onSelectTab(item.id);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                        isItemActive
                          ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)]'
                          : 'text-white hover:bg-white/5'
                      }`}
                    >
                      <ItemIcon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      )}

      {/* Desktop Sidebar (≥ 1024px or Chromebook): Visão geral as first item, then all others */}
      <aside aria-label="Painel Lateral" className={`flex flex-col w-64 bg-[var(--color-bg-header)] border-r border-white/10 shrink-0 min-h-[calc(100vh-130px)] p-4 space-y-2 sticky top-[120px] ${chromeBook ? '' : 'hidden lg:flex'}`}>
        <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider px-3 mb-2">
          Navegação Acadêmica
        </div>
        {[
          { id: 'visao_geral' as TabType, label: 'Visão Geral', icon: LayoutDashboard },
          { id: 'chamada' as TabType, label: 'Chamada', icon: CheckSquare },
          { id: 'notas' as TabType, label: 'Notas', icon: FileText },
          { id: 'relatorios' as TabType, label: 'Relatórios', icon: BarChart2 },
          { id: 'telao' as TabType, label: 'Telão/QR', icon: Tv },
          { id: 'docentes' as TabType, label: 'Docentes', icon: Users },
          { id: 'ajustes' as TabType, label: 'Ajustes', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold shadow-lg shadow-[var(--color-primary)]/20'
                  : 'text-[#8CA0BD] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </aside>
    </>
  );
};
