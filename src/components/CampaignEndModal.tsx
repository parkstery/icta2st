import React from 'react';
import { Award, RotateCcw, ShieldAlert, X } from 'lucide-react';
import type { CampaignEndReport } from '../sim';
import { DEFEAT_REASON_LABELS } from '../utils/simulationUi';

interface CampaignEndModalProps {
  report: CampaignEndReport | null;
  isOpen: boolean;
  onClose: () => void;
  onRestart: () => void;
}

export const CampaignEndModal: React.FC<CampaignEndModalProps> = ({
  report,
  isOpen,
  onClose,
  onRestart,
}) => {
  if (!isOpen || !report) return null;

  const isVictory = report.status === 'victory';
  const defeatInfo = report.defeatReason ? DEFEAT_REASON_LABELS[report.defeatReason] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-end-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            isVictory ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isVictory ? (
              <Award className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-red-700" aria-hidden="true" />
            )}
            <div>
              <h2 id="campaign-end-title" className="text-base font-bold text-slate-900">
                {isVictory
                  ? `365일 생존 게이트 통과 · 최종 등급 ${report.grade ?? '-'}`
                  : defeatInfo?.title ?? '캠페인 패배'}
              </h2>
              <p className="font-mono-num text-xs text-slate-600">
                종료 시점: Day {report.endDay} · Gate(≥55): {report.gatePassed ? 'PASS' : 'FAIL'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="종료 리포트 닫기"
            className="rounded p-1 text-slate-500 hover:bg-white/70 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {!isVictory && defeatInfo && (
            <p className="rounded border border-red-200 bg-red-50/70 px-3 py-2 text-red-900">
              {defeatInfo.summary}
            </p>
          )}

          {isVictory && (
            <p className="rounded border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-900">
              세계 안정성 게이트(≥ 55)를 충족한 상태로 365일 임기를 완수했습니다. 최종 등급은 Global Dominance ({report.finalGlobalDominance.toFixed(1)}) 기준으로 산정되었습니다.
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3 font-mono-num">
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <dt className="text-[11px] font-sans text-slate-500">최종 Global Stability</dt>
              <dd className="mt-0.5 text-lg font-bold text-slate-900">
                {report.finalGlobalStability.toFixed(2)}
              </dd>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <dt className="text-[11px] font-sans text-slate-500">최종 Global Dominance</dt>
              <dd className="mt-0.5 text-lg font-bold text-violet-800">
                {report.finalGlobalDominance.toFixed(2)}
              </dd>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <dt className="text-[11px] font-sans text-slate-500">최종 정당성</dt>
              <dd className="mt-0.5 text-base font-semibold text-slate-900">
                {report.finalLegitimacy.toFixed(1)}
              </dd>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <dt className="text-[11px] font-sans text-slate-500">최종 노출 · 확보 거점</dt>
              <dd className="mt-0.5 text-base font-semibold text-slate-900">
                {report.finalGlobalExposure.toFixed(1)} · {report.strongholdCount}개
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              지도 계속 둘러보기
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>새 캠페인 시작</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
