import React from 'react';
import { FolderOpen, Globe2, RotateCcw } from 'lucide-react';

export type WorkspaceFocusTab = 'public' | 'classified' | 'operations' | 'audits';

interface TopBarProps {
  day: number;
  status: 'running' | 'victory' | 'defeat';
  activeFeedTab: WorkspaceFocusTab;
  onSelectNav: (tab: WorkspaceFocusTab) => void;
  onOpenSaveModal: () => void;
  onQuickReset: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  day,
  status,
  activeFeedTab,
  onSelectNav,
  onOpenSaveModal,
  onQuickReset,
}) => {
  const navItems: Array<{ id: WorkspaceFocusTab; label: string }> = [
    { id: 'public', label: '공개 브리핑' },
    { id: 'classified', label: 'ICTA 기밀' },
    { id: 'operations', label: '작전 · 이벤트' },
    { id: 'audits', label: '월간 감사' },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
            <Globe2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2.5 truncate">
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              ICTA Next
            </span>
            <span className="hidden text-xs text-slate-500 sm:inline whitespace-nowrap">
              세계 안정성·이중권력 전략 본부
            </span>
            <span className="font-mono-num hidden border-l border-slate-200 pl-2.5 text-xs font-medium text-slate-600 md:inline whitespace-nowrap">
              Day {day} / 365 · {status === 'running' ? '작전 진행 중' : status === 'victory' ? '캠페인 종료 (생존)' : '캠페인 종료 (실패)'}
            </span>
          </div>
        </div>

        <nav aria-label="상황판 주요 섹션" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = activeFeedTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSaveModal}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>저장·불러오기</span>
          </button>
          <button
            type="button"
            onClick={onQuickReset}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>새 캠페인</span>
          </button>
        </div>
      </div>
    </header>
  );
};
