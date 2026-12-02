import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SEED,
  countStrongholds,
  type ActionType,
  type CampaignState,
  type CampaignView,
  type CommandRejection,
  type CountryId,
} from './sim';
import { BriefingPanel } from './components/BriefingPanel';
import { CampaignEndModal } from './components/CampaignEndModal';
import { CountryInspector } from './components/CountryInspector';
import { OrganizationHud, type PlaybackSpeed } from './components/OrganizationHud';
import { SaveLoadModal } from './components/SaveLoadModal';
import { TopBar, type WorkspaceFocusTab } from './components/TopBar';
import { WorldMap } from './components/WorldMap';
import {
  type MapViewMode,
  advanceCampaignDays,
  createInitialSnapshot,
  dispatchCommandImmediate,
  loadCampaignFromStorage,
  saveCampaignToStorage,
  syncCampaignSnapshot,
} from './utils/simulationUi';

const SPEED_INTERVAL_MS: Record<Exclude<PlaybackSpeed, 0>, number> = {
  1: 750,
  2: 280,
  4: 45,
};

export default function App() {
  const initial = useMemo(() => loadCampaignFromStorage(), []);

  const [snapshot, setSnapshot] = useState<{ state: CampaignState; view: CampaignView }>({
    state: initial.state,
    view: initial.view,
  });
  const [selectedCountryId, setSelectedCountryId] = useState<CountryId>('EEU_BALKAN');
  const [viewMode, setViewMode] = useState<MapViewMode>('stability');
  const [speed, setSpeed] = useState<PlaybackSpeed>(0);
  const [autoPauseOnCrisis, setAutoPauseOnCrisis] = useState<boolean>(true);
  const [activeFeedTab, setActiveFeedTab] = useState<WorkspaceFocusTab>('public');
  const [alertMessage, setAlertMessage] = useState<string | null>(
    initial.restored ? `저장된 캠페인을 복원했습니다 (Day ${initial.state.day}).` : null,
  );
  const [lastRejection, setLastRejection] = useState<CommandRejection | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false);
  const [endModalOpen, setEndModalOpen] = useState<boolean>(initial.state.status !== 'running');

  const autoPauseRef = useRef(autoPauseOnCrisis);
  autoPauseRef.current = autoPauseOnCrisis;

  const commitSnapshot = useCallback((next: { state: CampaignState; view: CampaignView }) => {
    setSnapshot(next);
    saveCampaignToStorage(next.state);
    if (next.state.status !== 'running') {
      setSpeed(0);
      setEndModalOpen(true);
    }
  }, []);

  const handleStepDays = useCallback(
    (days: number) => {
      setSnapshot((prev) => {
        if (prev.state.status !== 'running') return prev;
        const result = advanceCampaignDays(prev.state, days, autoPauseRef.current);
        saveCampaignToStorage(result.state);
        if (result.pausedForEvent) {
          setSpeed(0);
          setAlertMessage(result.pausedForEvent);
        }
        if (result.state.status !== 'running') {
          setSpeed(0);
          setEndModalOpen(true);
        }
        return { state: result.state, view: result.view };
      });
    },
    [],
  );

  // Playback timer
  useEffect(() => {
    if (speed === 0 || snapshot.state.status !== 'running') return;
    const intervalMs = SPEED_INTERVAL_MS[speed];
    const timer = window.setInterval(() => {
      handleStepDays(1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [speed, snapshot.state.status, handleStepDays]);

  const handleDispatchAction = useCallback(
    (actionType: ActionType) => {
      setLastRejection(null);
      setSnapshot((prev) => {
        const res = dispatchCommandImmediate(prev.state, {
          actionType,
          targetCountryId: selectedCountryId,
        });
        if (res.rejection) {
          setLastRejection(res.rejection);
          return prev;
        }
        saveCampaignToStorage(res.state);
        setAlertMessage(null);
        return { state: res.state, view: res.view };
      });
    },
    [selectedCountryId],
  );

  const handleResetSeed = useCallback(
    (seed: number = DEFAULT_SEED) => {
      const fresh = createInitialSnapshot(seed);
      setSpeed(0);
      setLastRejection(null);
      setAlertMessage(`새 캠페인이 시작되었습니다 (Seed ${seed}).`);
      setEndModalOpen(false);
      commitSnapshot(fresh);
    },
    [commitSnapshot],
  );

  const handleLoadState = useCallback(
    (loadedState: CampaignState) => {
      const synced = syncCampaignSnapshot(loadedState);
      setSpeed(0);
      setLastRejection(null);
      setAlertMessage(`Day ${synced.state.day} 캠페인을 불러왔습니다.`);
      commitSnapshot(synced);
    },
    [commitSnapshot],
  );

  const handleSelectNav = useCallback((tab: WorkspaceFocusTab) => {
    setActiveFeedTab(tab);
    const el = document.getElementById('briefing-workspace');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const selectedCountry = useMemo(
    () =>
      snapshot.view.countries.find((c) => c.id === selectedCountryId) ??
      snapshot.view.countries[0],
    [snapshot.view.countries, selectedCountryId],
  );

  const strongholdCount = useMemo(
    () => countStrongholds(snapshot.state.countries),
    [snapshot.state.countries],
  );

  const recentEventCountryIds = useMemo(() => {
    const latest = snapshot.view.recentGlobalEvents[snapshot.view.recentGlobalEvents.length - 1];
    return latest && snapshot.view.day - latest.day <= 14 ? latest.affectedCountryIds : [];
  }, [snapshot.view.recentGlobalEvents, snapshot.view.day]);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      <TopBar
        day={snapshot.view.day}
        status={snapshot.view.status}
        activeFeedTab={activeFeedTab}
        onSelectNav={handleSelectNav}
        onOpenSaveModal={() => setSaveModalOpen(true)}
        onQuickReset={() => handleResetSeed(snapshot.state.seed)}
      />

      <OrganizationHud
        view={snapshot.view}
        speed={speed}
        autoPauseOnCrisis={autoPauseOnCrisis}
        strongholdCount={strongholdCount}
        eventSchedule={snapshot.state.globalEventSchedule}
        alertMessage={alertMessage}
        onChangeSpeed={setSpeed}
        onStepDays={handleStepDays}
        onToggleAutoPause={setAutoPauseOnCrisis}
        onDismissAlert={() => setAlertMessage(null)}
      />

      {snapshot.state.status !== 'running' && !endModalOpen && (
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-2 text-xs text-white">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
            <span>
              캠페인이 Day {snapshot.state.endReport?.endDay ?? snapshot.state.day}에 종료되었습니다.
            </span>
            <button
              type="button"
              onClick={() => setEndModalOpen(true)}
              className="rounded bg-white px-2.5 py-1 font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              최종 리포트 보기
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
          <div className="space-y-4 xl:col-span-7 2xl:col-span-8 min-w-0">
            <WorldMap
              countries={snapshot.view.countries}
              links={snapshot.state.links}
              selectedCountryId={selectedCountry.id}
              viewMode={viewMode}
              recentEventCountryIds={recentEventCountryIds}
              onChangeViewMode={setViewMode}
              onSelectCountry={(id) => {
                setSelectedCountryId(id);
                setLastRejection(null);
              }}
            />

            <BriefingPanel
              activeTab={activeFeedTab}
              briefings={snapshot.state.briefings}
              pendingActions={snapshot.state.pendingActions}
              eventSchedule={snapshot.state.globalEventSchedule}
              eventHistory={snapshot.state.globalEventHistory}
              monthlyAudits={snapshot.state.monthlyAudits}
              onChangeTab={setActiveFeedTab}
              onSelectCountry={(id) => {
                setSelectedCountryId(id);
                setLastRejection(null);
              }}
            />
          </div>

          <div className="xl:col-span-5 2xl:col-span-4 min-w-0">
            <CountryInspector
              state={snapshot.state}
              country={selectedCountry}
              lastRejection={lastRejection}
              onDispatchAction={handleDispatchAction}
              onClearRejection={() => setLastRejection(null)}
            />
          </div>
        </div>
      </main>

      <SaveLoadModal
        isOpen={saveModalOpen}
        state={snapshot.state}
        onClose={() => setSaveModalOpen(false)}
        onLoadState={handleLoadState}
        onResetWithSeed={handleResetSeed}
      />

      <CampaignEndModal
        report={snapshot.state.endReport}
        isOpen={endModalOpen}
        onClose={() => setEndModalOpen(false)}
        onRestart={() => handleResetSeed(snapshot.state.seed)}
      />
    </div>
  );
}
