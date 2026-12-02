import React, { useState } from 'react';
import { Check, Copy, Download, RotateCcw, Upload, X } from 'lucide-react';
import { type CampaignState, DEFAULT_SEED, deserializeState, serializeState } from '../sim';

interface SaveLoadModalProps {
  isOpen: boolean;
  state: CampaignState;
  onClose: () => void;
  onLoadState: (nextState: CampaignState) => void;
  onResetWithSeed: (seed: number) => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  isOpen,
  state,
  onClose,
  onLoadState,
  onResetWithSeed,
}) => {
  const [importJson, setImportJson] = useState('');
  const [seedInput, setSeedInput] = useState(String(state.seed || DEFAULT_SEED));
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const exportedJson = serializeState(state);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedJson);
      setCopied(true);
      setStatusMsg({ kind: 'ok', text: '현재 캠페인 JSON(v2)을 클립보드에 복사했습니다.' });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setImportJson(exportedJson);
      setStatusMsg({ kind: 'ok', text: '아래 입력란에 JSON을 채웠습니다. 수동 복사해 주세요.' });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `icta_next_day${state.day}_seed${state.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({ kind: 'ok', text: '로컬 JSON 파일로 내보냈습니다.' });
  };

  const handleImport = () => {
    try {
      const restored = deserializeState(importJson);
      onLoadState(restored);
      setStatusMsg({
        kind: 'ok',
        text: `Day ${restored.day} 상태를 성공적으로 복원했습니다 (schemaVersion ${restored.schemaVersion}).`,
      });
      onClose();
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : '저장 데이터를 불러오지 못했습니다.',
      });
    }
  };

  const handleResetSeed = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(seedInput.trim(), 10);
    const nextSeed = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_SEED;
    onResetWithSeed(nextSeed);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-load-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="save-load-modal-title" className="text-base font-bold text-slate-900">
              캠페인 저장 · 불러오기 및 시드 설정
            </h2>
            <p className="text-xs text-slate-500">
              schemaVersion 2 JSON 직렬화 및 v1 레거시 자동 마이그레이션을 지원합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="창 닫기"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-xs">
          {statusMsg && (
            <div
              role="status"
              className={`rounded border px-3 py-2 font-medium ${
                statusMsg.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Export current state */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800">
                현재 상태 내보내기 (Day {state.day} · Seed {state.seed})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>JSON 복사</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>JSON 파일 저장</span>
                </button>
              </div>
            </div>
          </div>

          {/* Import JSON */}
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <label htmlFor="import-json-textarea" className="block font-bold text-slate-800">
              저장 JSON 붙여넣기 및 복원
            </label>
            <textarea
              id="import-json-textarea"
              rows={5}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='{"schemaVersion":2,"savedAt":"...","state":{...}}'
              className="font-mono-num w-full rounded-md border border-slate-300 bg-slate-50 p-2.5 text-[11px] text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleImport}
                disabled={importJson.trim().length === 0}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>JSON 복원 실행</span>
              </button>
            </div>
          </div>

          {/* Reset with custom deterministic seed */}
          <form onSubmit={handleResetSeed} className="space-y-2 border-t border-slate-200 pt-4">
            <label htmlFor="campaign-seed-input" className="block font-bold text-slate-800">
              결정론적 시드(Seed) 지정 후 새 캠페인 시작
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="campaign-seed-input"
                type="number"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                className="font-mono-num w-44 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>지정 시드로 초기화</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
