import React, { useMemo, useState } from 'react';
import { AlertTriangle, Eye, Shield } from 'lucide-react';
import type { CountryId, CountryView, Link } from '../sim';
import {
  COUNTRY_COORDS,
  LINK_TYPE_LABELS,
  type MapViewMode,
  formatMetricText,
  getCountryNodeColor,
  metricCenter,
} from '../utils/simulationUi';

interface WorldMapProps {
  countries: readonly CountryView[];
  links: readonly Link[];
  selectedCountryId: CountryId;
  viewMode: MapViewMode;
  recentEventCountryIds: readonly CountryId[];
  onChangeViewMode: (mode: MapViewMode) => void;
  onSelectCountry: (id: CountryId) => void;
}

interface GroupedEdge {
  key: string;
  from: CountryId;
  to: CountryId;
  links: Link[];
  hasDirectional: boolean;
  hasTensionOnly: boolean;
  maxWeight: number;
}

export const WorldMap: React.FC<WorldMapProps> = ({
  countries,
  links,
  selectedCountryId,
  viewMode,
  recentEventCountryIds,
  onChangeViewMode,
  onSelectCountry,
}) => {
  const [hoveredCountryId, setHoveredCountryId] = useState<CountryId | null>(null);

  const countryMap = useMemo(() => {
    const map = new Map<CountryId, CountryView>();
    for (const c of countries) map.set(c.id, c);
    return map;
  }, [countries]);

  const recentEventSet = useMemo(() => new Set(recentEventCountryIds), [recentEventCountryIds]);

  const groupedEdges = useMemo<GroupedEdge[]>(() => {
    const groups = new Map<string, GroupedEdge>();
    for (const link of links) {
      const a = link.from < link.to ? link.from : link.to;
      const b = link.from < link.to ? link.to : link.from;
      const key = `${a}__${b}`;
      const existing = groups.get(key);
      if (existing) {
        existing.links.push(link);
        existing.hasDirectional = existing.hasDirectional || !link.bidirectional;
        existing.hasTensionOnly = existing.hasTensionOnly && link.type === 'tension';
        existing.maxWeight = Math.max(existing.maxWeight, link.weight);
      } else {
        groups.set(key, {
          key,
          from: link.from,
          to: link.to,
          links: [link],
          hasDirectional: !link.bidirectional,
          hasTensionOnly: link.type === 'tension',
          maxWeight: link.weight,
        });
      }
    }
    return Array.from(groups.values());
  }, [links]);

  const focusId = hoveredCountryId ?? selectedCountryId;
  const activeCrisisCount = countries.reduce((acc, c) => acc + c.activeCrises.length, 0);

  return (
    <section
      aria-label="14개 권역 세계 전략 지도"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      {/* Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            14개 권역 지정학 네트워크
          </h2>
          <p className="text-xs text-slate-500">
            {viewMode === 'stability'
              ? `안정성 뷰 · 활성 위기 ${activeCrisisCount}건 · 추정 범위는 정보 커버리지(REQ-02)에 따라 표시`
              : '영향력·지배력 뷰 · 공식 관계와 은밀 지배(거점 ≥ 50) 기반 이중 권력 분포'}
          </p>
        </div>

        <div
          role="group"
          aria-label="지도 표시 모드"
          className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode('stability')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'stability'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>안정성 뷰</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('influence')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'influence'
                ? 'bg-violet-800 text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>영향력·지배력 뷰</span>
          </button>
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div className="relative bg-[#F8FAFC] px-2 py-2 sm:px-3">
        <svg
          viewBox="0 0 1000 455"
          className="w-full h-auto select-none"
          role="img"
          aria-label="14개국 안정성 및 전염 네트워크 지도"
        >
          <defs>
            <marker
              id="arrow-contagion"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
            </marker>
            <marker
              id="arrow-focus"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
            </marker>
          </defs>

          {/* Subtle Cartographic Graticule & Continent Silhouettes */}
          <g stroke="#E2E8F0" strokeWidth="0.7" strokeDasharray="3 4" opacity="0.7">
            <line x1="0" y1="150" x2="1000" y2="150" />
            <line x1="0" y1="265" x2="1000" y2="265" />
            <line x1="0" y1="365" x2="1000" y2="365" />
            <line x1="340" y1="0" x2="340" y2="475" />
            <line x1="630" y1="0" x2="630" y2="475" />
          </g>

          <g fill="#E8EEF5" stroke="#D2DCE8" strokeWidth="1">
            {/* North America */}
            <path d="M 70 95 L 250 75 L 295 145 L 240 225 L 185 245 L 125 215 L 85 150 Z" />
            {/* South America */}
            <path d="M 225 280 L 315 295 L 335 375 L 275 445 L 228 405 L 210 325 Z" />
            {/* Europe + Eurasia */}
            <path d="M 410 110 L 535 90 L 635 65 L 780 68 L 810 140 L 680 190 L 580 212 L 420 195 Z" />
            {/* Africa */}
            <path d="M 425 232 L 560 232 L 595 305 L 555 418 L 490 422 L 440 330 Z" />
            {/* Middle East & Asia */}
            <path d="M 580 218 L 730 198 L 915 130 L 940 235 L 880 340 L 795 335 L 725 295 L 630 295 L 585 255 Z" />
          </g>

          {/* 33 Relationship Links grouped cleanly */}
          <g>
            {groupedEdges.map((edge) => {
              const p1 = COUNTRY_COORDS[edge.from];
              const p2 = COUNTRY_COORDS[edge.to];
              const c1 = countryMap.get(edge.from);
              const c2 = countryMap.get(edge.to);

              const hasStage2Contagion =
                (c1?.activeCrises.some((cr) => cr.stage >= 2) ?? false) ||
                (c2?.activeCrises.some((cr) => cr.stage >= 2) ?? false);
              const hasStage1Crisis =
                (c1?.activeCrises.length ?? 0) > 0 || (c2?.activeCrises.length ?? 0) > 0;
              const isFocused = edge.from === focusId || edge.to === focusId;

              let stroke = '#CBD5E1';
              let strokeWidth = 1.1;
              let opacity = 0.7;

              if (hasStage2Contagion) {
                stroke = '#DC2626';
                strokeWidth = 2.1;
                opacity = 0.9;
              } else if (isFocused) {
                stroke = '#2563EB';
                strokeWidth = 2;
                opacity = 0.95;
              } else if (hasStage1Crisis) {
                stroke = '#EA580C';
                strokeWidth = 1.6;
                opacity = 0.8;
              }

              const dashArray = edge.hasTensionOnly ? '4 4' : hasStage2Contagion ? '6 3' : undefined;
              const linkSummary = edge.links
                .map((l) => `${LINK_TYPE_LABELS[l.type]} ${l.weight.toFixed(2)}`)
                .join(' · ');

              return (
                <line
                  key={edge.key}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  opacity={opacity}
                  markerEnd={
                    edge.hasDirectional
                      ? hasStage2Contagion
                        ? 'url(#arrow-contagion)'
                        : isFocused
                          ? 'url(#arrow-focus)'
                          : undefined
                      : undefined
                  }
                >
                  <title>{`${edge.from} ↔ ${edge.to}: ${linkSummary}`}</title>
                </line>
              );
            })}
          </g>

          {/* 14 Interactive Country Nodes */}
          <g>
            {countries.map((country) => {
              const coord = COUNTRY_COORDS[country.id];
              const isSelected = country.id === selectedCountryId;
              const isRecentGlobalEvent = recentEventSet.has(country.id);
              const colors = getCountryNodeColor(country, viewMode);
              const maxStage = country.activeCrises.reduce((m, c) => Math.max(m, c.stage), 0);
              const radius = 14 + Math.min(8, Math.round(country.globalWeight * 1.4));

              const primaryMetric =
                viewMode === 'stability'
                  ? formatMetricText(country.countryStability)
                  : `${country.officialStanding.toFixed(0)} / ${formatMetricText(country.hiddenControl)}`;

              const hiddenCenter = metricCenter(country.hiddenControl);
              const isKnownStronghold =
                (country.hiddenControl.kind === 'exact' && country.hiddenControl.value >= 50) ||
                (country.hiddenControl.kind === 'range' && country.hiddenControl.min >= 50);

              const labelX = coord.x + (coord.labelDx ?? 0);
              const labelY = coord.y + (coord.labelDy ?? (radius + 14));

              return (
                <g
                  key={country.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${country.name} (${country.id}) 선택 · ${
                    viewMode === 'stability' ? `안정성 ${primaryMetric}` : `공식/은밀 ${primaryMetric}`
                  }${maxStage > 0 ? ` · 위기 Stage ${maxStage}` : ''}`}
                  className="cursor-pointer focus:outline-none"
                  onClick={() => onSelectCountry(country.id)}
                  onMouseEnter={() => setHoveredCountryId(country.id)}
                  onMouseLeave={() => setHoveredCountryId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCountry(country.id);
                    }
                  }}
                >
                  {/* Crisis Stage pulse / Early Warning ring */}
                  {maxStage > 0 && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={radius + 6}
                      fill="none"
                      stroke={maxStage >= 3 ? '#B91C1C' : maxStage === 2 ? '#DC2626' : '#EA580C'}
                      strokeWidth={2.2}
                      className="crisis-ring-pulse"
                    />
                  )}
                  {maxStage === 0 && country.earlyWarning && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={radius + 5}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                  )}

                  {/* Selected Halo */}
                  {isSelected && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={radius + 8}
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth={2}
                    />
                  )}

                  {/* Main Country Circle */}
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={radius}
                    fill={colors.fill}
                    stroke={isSelected ? '#0F172A' : colors.stroke}
                    strokeWidth={isSelected ? 2.5 : 1.8}
                  />

                  {/* Stronghold inner ring in Influence view */}
                  {viewMode === 'influence' && (isKnownStronghold || hiddenCenter >= 52) && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={radius - 5}
                      fill="none"
                      stroke="#6D28D9"
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                    />
                  )}

                  {/* Recent global event marker */}
                  {isRecentGlobalEvent && (
                    <circle
                      cx={coord.x + radius - 2}
                      cy={coord.y - radius + 2}
                      r={4}
                      fill="#0284C7"
                      stroke="#FFFFFF"
                      strokeWidth={1.2}
                    />
                  )}

                  {/* Score inside node */}
                  <text
                    x={coord.x}
                    y={coord.y + 3.5}
                    textAnchor="middle"
                    className="font-mono-num pointer-events-none fill-slate-900 text-[10px] font-semibold"
                  >
                    {viewMode === 'stability'
                      ? formatMetricText(country.countryStability)
                      : `${country.officialStanding.toFixed(0)}`}
                  </text>

                  {/* Crisis Stage Tag */}
                  {maxStage > 0 && (
                    <g transform={`translate(${coord.x - radius + 1}, ${coord.y - radius - 1})`}>
                      <rect
                        x="-9"
                        y="-7"
                        width="18"
                        height="13"
                        rx="3"
                        fill={maxStage >= 2 ? '#B91C1C' : '#EA580C'}
                      />
                      <text
                        x="0"
                        y="2.5"
                        textAnchor="middle"
                        className="font-mono-num pointer-events-none fill-white text-[8px] font-bold"
                      >
                        S{maxStage}
                      </text>
                    </g>
                  )}

                  {/* Country Label with subtle halo for crisp legibility over links */}
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor="middle"
                    style={{ paintOrder: 'stroke', stroke: '#F8FAFC', strokeWidth: '3.5px', strokeLinejoin: 'round' }}
                    className="pointer-events-none fill-slate-800 text-[10.5px] font-semibold"
                  >
                    {coord.shortLabel}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Legend bar */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-2 pt-2 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {viewMode === 'stability' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  안정 (≥70)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-700" />
                  보통 (54–69)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                  취약 (&lt;54)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-700" />
                  활성 위기 (S1–S3)
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-700" />
                  공식 우호 (Standing ≥65)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-700" />
                  비밀 거점 추정 (Hidden ≥50)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                  중립 / 저영향권
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block h-0.5 w-4 shrink-0 bg-red-600" />
              Stage 2+ 전염 활성 링크
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
              점선 링: Stage 0 조기경보 (정보 ≥35)
            </span>
          </div>
        </div>
      </div>

      {/* Accessible 14-Region Quick Selector Strip */}
      <div className="border-t border-slate-200 bg-white px-3 py-2.5">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-7">
          {countries.map((c) => {
            const selected = c.id === selectedCountryId;
            const maxStage = c.activeCrises.reduce((m, cr) => Math.max(m, cr.stage), 0);
            const valueText =
              viewMode === 'stability'
                ? formatMetricText(c.countryStability)
                : `${c.officialStanding.toFixed(0)}`;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCountry(c.id)}
                className={`flex items-center justify-between gap-1 rounded border px-2 py-1 text-left text-[11px] transition-colors cursor-pointer ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : maxStage > 0
                      ? 'border-red-200 bg-red-50/70 text-slate-900 hover:border-red-400'
                      : 'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-slate-400'
                }`}
              >
                <span className="truncate font-medium">{COUNTRY_COORDS[c.id].shortLabel}</span>
                <span
                  className={`font-mono-num shrink-0 text-[10px] font-semibold ${
                    selected ? 'text-slate-200' : maxStage > 0 ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  {maxStage > 0 ? `S${maxStage}` : valueText}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
