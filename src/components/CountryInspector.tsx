import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Lock, ShieldAlert } from 'lucide-react';
import type { ActionType, CampaignState, CommandRejection, CountryMetricView, CountryView } from '../sim';
import {
  COVERT_ACTIONS,
  CRISIS_TYPE_LABELS,
  INTEL_TIER_DESC,
  MODIFIER_LABELS,
  OFFICIAL_ACTIONS,
  REGIME_LABELS,
  computeActionPreview,
  formatMetricText,
} from '../utils/simulationUi';

interface CountryInspectorProps {
  state: CampaignState;
  country: CountryView;
  lastRejection: CommandRejection | null;
  onDispatchAction: (actionType: ActionType) => void;
  onClearRejection: () => void;
}

interface MetricRowProps {
  label: string;
  metric: CountryMetricView;
  invertDanger?: boolean;
  highlightViolet?: boolean;
}

const MetricBarRow: React.FC<MetricRowProps> = ({
  label,
  metric,
  invertDanger = false,
  highlightViolet = false,
}) => {
  const isExact = metric.kind === 'exact';
  const center = isExact ? metric.value : (metric.min + metric.max) / 2;

  let barColor = 'bg-blue-700';
  if (highlightViolet) {
    barColor = 'bg-violet-700';
  } else if (invertDanger) {
    barColor = center >= 65 ? 'bg-red-600' : center >= 48 ? 'bg-amber-600' : 'bg-emerald-600';
  } else {
    barColor = center < 40 ? 'bg-red-600' : center < 55 ? 'bg-amber-600' : 'bg-emerald-600';
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-mono-num font-semibold text-slate-900">
          {formatMetricText(metric)}
          {!isExact && <span className="ml-1 text-[10px] font-normal text-slate-400">추정</span>}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-sm bg-slate-100">
        {isExact ? (
          <div
            className={`h-full transition-all ${barColor}`}
            style={{ width: `${Math.max(0, Math.min(100, metric.value))}%` }}
          />
        ) : (
          <>
            <div
              className="absolute top-0 bottom-0 bg-slate-200"
              style={{ left: '0%', width: `${metric.min}%` }}
            />
            <div
              className={`absolute top-0 bottom-0 opacity-75 ${barColor}`}
              style={{
                left: `${metric.min}%`,
                width: `${Math.max(3, metric.max - metric.min)}%`,
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};

export const CountryInspector: React.FC<CountryInspectorProps> = ({
  state,
  country,
  lastRejection,
  onDispatchAction,
  onClearRejection,
}) => {
  const [actionTab, setActionTab] = useState<'official' | 'covert'>('official');
  const [hoveredAction, setHoveredAction] = useState<ActionType | null>(null);

  const activeList = actionTab === 'official' ? OFFICIAL_ACTIONS : COVERT_ACTIONS;
  const previewActionType = hoveredAction && (
    (actionTab === 'official' && !hoveredAction.startsWith('OP_')) ||
    (actionTab === 'covert' && hoveredAction.startsWith('OP_'))
  )
    ? hoveredAction
    : activeList[0].type;

  const previewInfo = computeActionPreview(state, country, previewActionType);

  const tierTone =
    country.intelTier === 'HIGH'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : country.intelTier === 'MEDIUM'
        ? 'border-sky-200 bg-sky-50 text-sky-900'
        : 'border-amber-200 bg-amber-50 text-amber-900';

  return (
    <aside
      aria-label="선택 국가 정밀 분석 및 작전 지시"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col"
    >
      {/* Country Header */}
      <div className="border-b border-slate-200 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{country.name}</h2>
              <span className="font-mono-num text-xs font-medium text-slate-400">
                {country.id}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {country.region} · {REGIME_LABELS[country.regimeType]} · {country.economyProfile}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] text-slate-500">종합 안정성</div>
            <div className="font-mono-num text-lg font-bold text-slate-900">
              {formatMetricText(country.countryStability)}
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
          <span className="font-mono-num">가중치 {country.globalWeight.toFixed(1)}</span>
          <span className="text-slate-300">·</span>
          <span className="font-mono-num">주권 민감도 {country.sovereigntySensitivity.toFixed(2)}</span>
          {country.specialTags.map((tag) => (
            <React.Fragment key={tag}>
              <span className="text-slate-300">·</span>
              <span className="font-semibold text-slate-700">
                {tag === 'Council Pillar' ? '이사회 핵심축' : '전염 교차로'}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* REQ-02 Intelligence Coverage Banner */}
      <div className={`border-b px-4 py-2 text-xs ${tierTone}`}>
        <div className="flex items-center justify-between gap-2 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            정보 커버리지 {country.intelCoverage.toFixed(0)}% ({country.intelTier})
          </span>
          {country.earlyWarning && (
            <span className="inline-flex items-center gap-1 text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Stage 0 조기경보 활성
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] opacity-90">{INTEL_TIER_DESC[country.intelTier]}</p>
      </div>

      {/* Active Crises & Modifiers */}
      {(country.activeCrises.length > 0 || country.activeModifiers.length > 0 || country.earlyWarning) && (
        <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 space-y-2 text-xs">
          {country.activeCrises.map((crisis) => (
            <div
              key={crisis.id}
              className="flex items-center justify-between rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-red-900"
            >
              <span className="font-semibold">
                {CRISIS_TYPE_LABELS[crisis.type]} · Stage {crisis.stage}
              </span>
              <span className="font-mono-num text-[11px]">경과 {crisis.activeDays}일</span>
            </div>
          ))}

          {country.earlyWarning && country.activeCrises.length === 0 && (
            <div className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-900">
              <div className="font-semibold">Stage 0 위기 압력 축적 관측</div>
              {country.intelTier === 'HIGH' ? (
                <div className="mt-0.5 text-[11px]">
                  주원인: {country.crisisCause ? CRISIS_TYPE_LABELS[country.crisisCause] : '복합 요인'}
                  {country.estimatedDaysToOutbreak !== null
                    ? ` · 예상 발발까지 약 ${country.estimatedDaysToOutbreak}일`
                    : ''}
                </div>
              ) : (
                <div className="mt-0.5 text-[11px]">
                  정밀 원인·잔여일 확인에는 정보 커버리지 70% 이상 필요
                </div>
              )}
            </div>
          )}

          {country.activeModifiers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {country.activeModifiers.map((mod, idx) => (
                <span
                  key={`${mod.kind}_${idx}`}
                  className="font-mono-num inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-900"
                >
                  <CheckCircle2 className="h-3 w-3 text-blue-700" aria-hidden="true" />
                  {MODIFIER_LABELS[mod.kind]} ({mod.remainingDays}일)
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4 Pillars + Economic Stress + Influence */}
      <div className="border-b border-slate-200 px-4 py-3 space-y-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <MetricBarRow label="정치 안정 (P)" metric={country.politicalStability} />
          <MetricBarRow label="경제 건전 (E)" metric={country.economicHealth} />
          <MetricBarRow label="사회 안정 (S)" metric={country.socialStability} />
          <MetricBarRow label="지정학 안보 (G)" metric={country.geopoliticalSecurity} />
          <MetricBarRow label="경제 스트레스" metric={country.economicStress} invertDanger />
          <MetricBarRow label="은밀 지배 (거점 ≥ 50)" metric={country.hiddenControl} highlightViolet />
        </div>

        {/* Exact observable bilateral metrics */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-2.5 text-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">공식 관계 (Standing)</span>
              <span className="font-mono-num font-semibold text-blue-800">
                {country.officialStanding.toFixed(1)}
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-slate-500">
              {country.officialStanding >= 65 ? '은폐 보너스 적용 (노출 -40%)' : '65 이상 시 공작 은폐 -40%'}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">현지 의심 (발각 60)</span>
              <span
                className={`font-mono-num font-semibold ${
                  country.localSuspicion >= 45 ? 'text-red-700' : 'text-slate-800'
                }`}
              >
                {country.localSuspicion.toFixed(1)} / 60
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-slate-500">
              {country.localSuspicion >= 45 ? '스캔들 임계치 근접' : '60 도달 시 현지 발각'}
            </div>
          </div>
        </div>
      </div>

      {/* Action Dispatch Console */}
      <div className="px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            작전 개입 실행
          </h3>
          <div
            role="tablist"
            aria-label="작전 채널 선택"
            className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'official'}
              onClick={() => setActionTab('official')}
              className={`rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                actionTab === 'official'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              공식 조치 (4)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'covert'}
              onClick={() => setActionTab('covert')}
              className={`rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                actionTab === 'covert'
                  ? 'bg-amber-800 text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              비밀 공작 (5)
            </button>
          </div>
        </div>

        {lastRejection && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-900"
          >
            <div className="flex items-start gap-1.5">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" />
              <span>{lastRejection.message}</span>
            </div>
            <button
              type="button"
              onClick={onClearRejection}
              className="font-semibold text-red-700 hover:text-red-900 shrink-0 cursor-pointer"
            >
              확인
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          {activeList.map((spec) => {
            const info = computeActionPreview(state, country, spec.type);
            const disabled = info.disabledReason !== null;
            return (
              <button
                key={spec.type}
                type="button"
                disabled={disabled}
                onMouseEnter={() => setHoveredAction(spec.type)}
                onFocus={() => setHoveredAction(spec.type)}
                onClick={() => onDispatchAction(spec.type)}
                className={`w-full rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                  disabled
                    ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                    : spec.isCovert
                      ? 'border-amber-200 bg-amber-50/40 text-slate-900 hover:border-amber-500 hover:bg-amber-50'
                      : 'border-blue-200 bg-blue-50/30 text-slate-900 hover:border-blue-500 hover:bg-blue-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{spec.label}</span>
                  <span className="font-mono-num text-xs font-semibold shrink-0">
                    {info.cost} {info.costUnit} · {info.delayDays === 0 ? '당일' : `${info.delayDays}일`}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate opacity-80">{spec.summary}</span>
                  {info.disabledReason && (
                    <span className="inline-flex items-center gap-0.5 text-red-600 shrink-0">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {info.disabledReason}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Action Cost & Impact Preview Panel */}
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs space-y-1">
          <div className="flex items-center justify-between font-semibold text-slate-800">
            <span>사전 예측 · {previewInfo.spec.label}</span>
            <span className="font-mono-num text-slate-600">
              비용 {previewInfo.cost} {previewInfo.costUnit}
            </span>
          </div>
          <p className="text-[11px] text-slate-700">{previewInfo.spec.effectDetails}</p>
          <p className="text-[11px] text-slate-600">{previewInfo.spec.pressureRule}</p>
          {previewInfo.spec.isCovert && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-[11px] text-amber-900">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{previewInfo.exposureMultText}</span>
              {previewInfo.projectedSuspicionDelta && previewInfo.projectedExposureDelta && (
                <span className="font-mono-num font-semibold">
                  (성공 시 의심 {previewInfo.projectedSuspicionDelta}, 노출 {previewInfo.projectedExposureDelta})
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
