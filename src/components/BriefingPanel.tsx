import React from 'react';
import { CalendarClock, FileText, Lock, Scale } from 'lucide-react';
import { GLOBAL_EVENT_WINDOWS } from '../sim';
import type {
  BriefingEntry,
  CountryId,
  GlobalEventRecord,
  MonthlyAuditRecord,
  PendingAction,
  ScheduledGlobalEvent,
} from '../sim';
import { ACTION_UI_SPECS, GLOBAL_EVENT_LABELS } from '../utils/simulationUi';
import type { WorkspaceFocusTab } from './TopBar';

interface BriefingPanelProps {
  activeTab: WorkspaceFocusTab;
  briefings: readonly BriefingEntry[];
  pendingActions: readonly PendingAction[];
  eventSchedule: readonly ScheduledGlobalEvent[];
  eventHistory: readonly GlobalEventRecord[];
  monthlyAudits: readonly MonthlyAuditRecord[];
  onChangeTab: (tab: WorkspaceFocusTab) => void;
  onSelectCountry: (id: CountryId) => void;
}

export const BriefingPanel: React.FC<BriefingPanelProps> = ({
  activeTab,
  briefings,
  pendingActions,
  eventSchedule,
  eventHistory,
  monthlyAudits,
  onChangeTab,
  onSelectCountry,
}) => {
  const publicLogs = briefings.filter((b) => b.channel === 'public').slice(-60).reverse();
  const classifiedLogs = briefings.filter((b) => b.channel === 'classified').slice(-60).reverse();
  const historyById = new Map(eventHistory.map((h) => [h.id, h]));

  const tabs: Array<{ id: WorkspaceFocusTab; label: string; count?: number }> = [
    { id: 'public', label: '공개 뉴스', count: publicLogs.length },
    { id: 'classified', label: 'ICTA 기밀 브리핑', count: classifiedLogs.length },
    {
      id: 'operations',
      label: '대기 작전 · 글로벌 이벤트',
      count: pendingActions.length,
    },
    { id: 'audits', label: '월간 감사 이력', count: monthlyAudits.length },
  ];

  return (
    <section
      id="briefing-workspace"
      aria-label="브리핑 및 감사 기록"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <div role="tablist" aria-label="브리핑 채널 탭" className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono-num text-[10.5px] ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto p-4">
        {activeTab === 'public' && (
          <div className="space-y-2">
            {publicLogs.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>아직 보도된 공개 뉴스가 없습니다. 시간을 진행하거나 공식 조치를 실행하세요.</span>
              </div>
            ) : (
              publicLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-semibold text-slate-500">
                        Day {entry.day}
                      </span>
                      <span className="font-bold text-slate-900">{entry.title}</span>
                    </div>
                    <p className="text-slate-600">{entry.detail}</p>
                  </div>
                  {entry.countryId && (
                    <button
                      type="button"
                      onClick={() => onSelectCountry(entry.countryId!)}
                      className="font-mono-num shrink-0 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {entry.countryId}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'classified' && (
          <div className="space-y-2">
            {classifiedLogs.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>아직 기록된 ICTA 기밀 브리핑이 없습니다.</span>
              </div>
            ) : (
              classifiedLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-semibold text-amber-800">
                        Day {entry.day}
                      </span>
                      <span className="font-bold text-slate-900">{entry.title}</span>
                    </div>
                    <p className="text-slate-700">{entry.detail}</p>
                  </div>
                  {entry.countryId && (
                    <button
                      type="button"
                      onClick={() => onSelectCountry(entry.countryId!)}
                      className="font-mono-num shrink-0 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {entry.countryId}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'operations' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Pending Actions Queue */}
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <CalendarClock className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                <span>집행 대기 중 작전 ({pendingActions.length})</span>
              </h3>
              {pendingActions.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">현재 대기 중인 작전이 없습니다.</p>
              ) : (
                <div className="space-y-1.5">
                  {pendingActions.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {ACTION_UI_SPECS[act.actionType].label}
                        </span>
                        <span className="ml-2 font-mono-num text-[11px] text-slate-500">
                          → {act.targetCountryId}
                        </span>
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-blue-800">
                        {act.remainingDelay === 0 ? '다음 틱 즉시 처리' : `잔여 ${act.remainingDelay}일`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5-Window Global Event Schedule */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800">
                Phase 2 글로벌 이벤트 5-윈도우 타임라인
              </h3>
              <div className="space-y-1.5">
                {eventSchedule.map((slot) => {
                  const win = GLOBAL_EVENT_WINDOWS.find((w) => w.slotIndex === slot.slotIndex);
                  const record = historyById.get(slot.id);
                  return (
                    <div
                      key={slot.id}
                      className={`rounded border px-2.5 py-1.5 text-xs ${
                        slot.executed
                          ? 'border-amber-200 bg-amber-50/70'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {GLOBAL_EVENT_LABELS[slot.type]}
                        </span>
                        <span className="font-mono-num text-[11px] font-medium text-slate-600">
                          {slot.executed
                            ? `발동 완료 · Day ${record?.day ?? slot.triggerDay}`
                            : `예정 구간 Day ${win?.minDay ?? '?'}~${win?.maxDay ?? '?'}`}
                        </span>
                      </div>
                      {record && (
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          영향권: {record.affectedCountryIds.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'audits' && (
          <div>
            {monthlyAudits.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                <Scale className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>첫 월간 이사회 감사는 Day 30에 실시됩니다.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-1.5 pr-3">감사일</th>
                      <th className="py-1.5 pr-3">세계 안정성</th>
                      <th className="py-1.5 pr-3">글로벌 노출</th>
                      <th className="py-1.5 pr-3">최근 스캔들</th>
                      <th className="py-1.5 pr-3">기본 증감</th>
                      <th className="py-1.5 pr-3">페널티</th>
                      <th className="py-1.5 pr-3">최종 증감</th>
                      <th className="py-1.5">감사 후 정당성</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono-num">
                    {monthlyAudits
                      .slice()
                      .reverse()
                      .map((row) => (
                        <tr key={row.day}>
                          <td className="py-1.5 pr-3 font-semibold text-slate-900">Day {row.day}</td>
                          <td className="py-1.5 pr-3">{row.globalStability.toFixed(1)}</td>
                          <td className="py-1.5 pr-3">{row.globalExposure.toFixed(1)}</td>
                          <td className="py-1.5 pr-3">{row.recentScandalCount}회</td>
                          <td className="py-1.5 pr-3">
                            {row.baseDelta >= 0 ? `+${row.baseDelta}` : row.baseDelta}
                          </td>
                          <td className="py-1.5 pr-3 text-red-700">{row.penalty}</td>
                          <td
                            className={`py-1.5 pr-3 font-semibold ${
                              row.auditDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {row.auditDelta >= 0 ? `+${row.auditDelta}` : row.auditDelta}
                          </td>
                          <td className="py-1.5 font-semibold text-slate-900">
                            {row.legitimacyAfter.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
