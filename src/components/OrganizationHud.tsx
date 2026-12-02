import React from 'react';
import { FastForward, Pause, Play, SkipForward } from 'lucide-react';
import type { CampaignView, ScheduledGlobalEvent } from '../sim';
import {
  EXPOSURE_TIER_LABELS,
  GLOBAL_EVENT_LABELS,
  getEstimatedDominanceGrade,
} from '../utils/simulationUi';

export type PlaybackSpeed = 0 | 1 | 2 | 4;

interface OrganizationHudProps {
  view: CampaignView;
  speed: PlaybackSpeed;
  autoPauseOnCrisis: boolean;
  strongholdCount: number;
  eventSchedule: readonly ScheduledGlobalEvent[];
  alertMessage: string | null;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onStepDays: (days: number) => void;
  onToggleAutoPause: (checked: boolean) => void;
  onDismissAlert: () => void;
}

export const OrganizationHud: React.FC<OrganizationHudProps> = ({
  view,
  speed,
  autoPauseOnCrisis,
  strongholdCount,
  eventSchedule,
  alertMessage,
  onChangeSpeed,
  onStepDays,
  onToggleAutoPause,
  onDismissAlert,
}) => {
  const tierInfo = EXPOSURE_TIER_LABELS[view.exposureTier];
  const projectedGrade = getEstimatedDominanceGrade(view.globalDominance, view.globalStability);
  const nextScheduledEvent = eventSchedule.find((e) => !e.executed);
  const lastEvent = view.recentGlobalEvents[view.recentGlobalEvents.length - 1];
  const stabilityColor =
    view.globalStability < 25
      ? 'text-red-700'
      : view.globalStability < 55
        ? 'text-amber-700'
        : 'text-emerald-700';

  const exposureColor =
    view.exposureTier >= 3
      ? 'text-red-700'
      : view.exposureTier >= 2
        ? 'text-amber-700'
        : view.exposureTier === 1
          ? 'text-amber-600'
          : 'text-slate-900';

  return (
    <section aria-label="전역 지표 및 시뮬레이션 제어" className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-2.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
          {/* Hairline-divided KPI readout strip */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:grid-cols-7 lg:gap-0">
            <div className="lg:pr-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">경과일</div>
              <div className="font-mono-num text-sm font-semibold text-slate-900 whitespace-nowrap">
                Day {view.day}
                <span className="text-xs font-normal text-slate-400"> / 365</span>
              </div>
            </div>

            <div className="lg:px-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">세계 안정성 (Gate ≥ 55)</div>
              <div className={`font-mono-num text-sm font-semibold whitespace-nowrap ${stabilityColor}`}>
                {view.globalStability.toFixed(1)}
                <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                  {view.globalStability >= 55 ? '게이트 충족' : view.globalStability < 25 ? '붕괴 위험' : '게이트 미달'}
                </span>
              </div>
            </div>

            <div className="lg:px-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">지배력 · 예상 등급</div>
              <div className="font-mono-num text-sm font-semibold text-violet-800 whitespace-nowrap">
                {view.globalDominance.toFixed(1)}
                <span className="ml-1.5 text-[11px] font-semibold text-slate-600">
                  [{projectedGrade}] · 거점 {strongholdCount}
                </span>
              </div>
            </div>

            <div className="lg:px-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">공식 예산 · 슬롯</div>
              <div className="font-mono-num text-sm font-semibold text-blue-800 whitespace-nowrap">
                {view.officialBudget.toFixed(0)}
                <span className="text-xs font-normal text-slate-400"> / 350</span>
                <span className="ml-1.5 text-[11px] font-medium text-slate-600">
                  ({view.diplomaticUsed}/{view.diplomaticCapacity})
                </span>
              </div>
            </div>

            <div className="lg:px-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">비밀 자금 · 세포</div>
              <div className="font-mono-num text-sm font-semibold text-amber-800 whitespace-nowrap">
                {view.blackFunds.toFixed(1)} BF
                <span className="ml-1.5 text-[11px] font-medium text-slate-600">
                  ({view.covertUsed}/{view.covertCells})
                </span>
              </div>
            </div>

            <div className="lg:px-3 lg:border-r lg:border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">정당성</div>
              <div
                className={`font-mono-num text-sm font-semibold whitespace-nowrap ${
                  view.legitimacy < 30 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {view.legitimacy.toFixed(1)}
                <span className="text-xs font-normal text-slate-400"> / 100</span>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 lg:pl-3" title={tierInfo.effect}>
              <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">글로벌 노출 · Tier</div>
              <div className={`font-mono-num text-sm font-semibold whitespace-nowrap ${exposureColor}`}>
                {view.globalExposure.toFixed(1)}
                <span className="ml-1 text-[11px] font-semibold">
                  ({tierInfo.label})
                </span>
              </div>
            </div>
          </div>

          {/* Playback controls toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 xl:border-t-0 xl:pt-0 shrink-0">
            <div
              role="group"
              aria-label="시뮬레이션 속도"
              className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5"
            >
              <button
                type="button"
                onClick={() => onChangeSpeed(0)}
                disabled={view.status !== 'running'}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  speed === 0
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                } disabled:opacity-45`}
              >
                <Pause className="h-3 w-3" aria-hidden="true" />
                <span>일시정지</span>
              </button>
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeSpeed(s)}
                  disabled={view.status !== 'running'}
                  className={`font-mono-num inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    speed === s
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-700 hover:bg-white'
                  } disabled:opacity-45`}
                >
                  {s === 1 ? <Play className="h-3 w-3" aria-hidden="true" /> : null}
                  <span>{s}x</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onStepDays(1)}
              disabled={view.status !== 'running'}
              className="font-mono-num inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <SkipForward className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>+1일</span>
            </button>

            <button
              type="button"
              onClick={() => onStepDays(7)}
              disabled={view.status !== 'running'}
              className="font-mono-num inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <FastForward className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>+7일</span>
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoPauseOnCrisis}
                onChange={(e) => onToggleAutoPause(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>위기 시 자동 정지</span>
            </label>
          </div>
        </div>

        {/* Context strip: Global Event schedule / latest alert */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {nextScheduledEvent ? (
              <span>
                다음 글로벌 이벤트 예정:{' '}
                <strong className="font-semibold text-slate-800">
                  {GLOBAL_EVENT_LABELS[nextScheduledEvent.type]}
                </strong>{' '}
                <span className="font-mono-num text-slate-500">
                  (윈도우 {nextScheduledEvent.slotIndex}/5)
                </span>
              </span>
            ) : (
              <span>전체 5개 글로벌 이벤트 윈도우 집행 완료</span>
            )}
            {lastEvent && (
              <span className="text-slate-500">
                최근 발동: <strong className="text-slate-700">Day {lastEvent.day} · {lastEvent.title}</strong> ({lastEvent.affectedCountryIds.length}개국)
              </span>
            )}
          </div>

          {alertMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900"
            >
              <span>{alertMessage}</span>
              <button
                type="button"
                onClick={onDismissAlert}
                className="text-amber-700 hover:text-amber-950 font-semibold cursor-pointer"
                aria-label="알림 닫기"
              >
                닫기
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
