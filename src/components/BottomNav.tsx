import React from 'react';
import { CheckSquare, FileText, BarChart2, Tv, Users, Sliders } from 'lucide-react';

export type TabType = 'chamada' | 'notas' | 'relatorios' | 'telao' | 'docentes' | 'ajustes';

interface BottomNavProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const tabs = [
    { id: 'chamada' as TabType, label: 'Chamada', icon: CheckSquare },
    { id: 'notas' as TabType, label: 'Notas', icon: FileText },
    { id: 'relatorios' as TabType, label: 'Relatórios', icon: BarChart2 },
    { id: 'telao' as TabType, label: 'Telão/QR', icon: Tv },
    { id: 'docentes' as TabType, label: 'Docentes', icon: Users },
    { id: 'ajustes' as TabType, label: 'Ajustes', icon: Sliders },
  ];

  return (
    <>
      {/* Mobile Bottom Bar */}
      <nav aria-label="Navegação Principal" className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-bg-header)]/95 backdrop-blur-md border-t border-white/10 z-40 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-2xl">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex-1 min-h-[48px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all ${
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
      </nav>

      {/* Desktop Sidebar (≥ 1024px) */}
      <aside aria-label="Painel Lateral" className="hidden lg:flex flex-col w-64 bg-[var(--color-bg-header)] border-r border-white/10 shrink-0 min-h-[calc(100vh-130px)] p-4 space-y-2 sticky top-[120px]">
        <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider px-3 mb-2">
          Navegação Acadêmica
        </div>
        {tabs.map((tab) => {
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
