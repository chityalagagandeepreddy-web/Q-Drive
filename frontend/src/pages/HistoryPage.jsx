import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  Navigation,
  Camera,
  Video,
  LocateFixed,
  RefreshCw,
  Calendar,
  TrendingUp,
  Info,
} from 'lucide-react';
import { getGpsTrafficHistory } from '../services/api';

function getConditionBadge(condition) {
  switch (condition) {
    case 'LOW':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'MODERATE':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'SEVERE':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export default function HistoryPage() {
  const [dateFilter, setDateFilter] = useState('');
  const [gpsObs, setGpsObs] = useState([]);
  const [loadingGps, setLoadingGps] = useState(false);
  const [gpsErr, setGpsErr] = useState(null);

  const loadGpsHistory = useCallback(async (selectedDate = dateFilter) => {
    setLoadingGps(true);
    setGpsErr(null);
    try {
      const res = await getGpsTrafficHistory(selectedDate || null, 50);
      setGpsObs(res?.observations || []);
    } catch (err) {
      setGpsErr(err?.response?.data?.detail || 'Unable to load GPS traffic history.');
    } finally {
      setLoadingGps(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    loadGpsHistory(dateFilter);
  }, [dateFilter, loadGpsHistory]);

  const latestObs = gpsObs[0] || null;
  const prevObs = gpsObs[1] || null;
  const speedDelta =
    latestObs && prevObs && latestObs.current_speed_kmh != null && prevObs.current_speed_kmh != null
      ? Number((latestObs.current_speed_kmh - prevObs.current_speed_kmh).toFixed(1))
      : null;

  const historyItems = [
    {
      id: 1,
      type: "ROUTE",
      title: "San Francisco NW Junction to Downtown Terminal",
      date: "Today, 4:25 PM",
      status: "Optimal Route Found",
      details: "14 min (3.6 km) • Lower traffic route selected"
    },
    {
      id: 2,
      type: "PHOTO",
      title: "Main Street & 5th Ave Photo Scan",
      date: "Today, 2:10 PM",
      status: "Completed",
      details: "42 vehicles detected • Heavy traffic level"
    },
    {
      id: 3,
      type: "VIDEO",
      title: "Highway 101 Traffic Clip Analysis",
      date: "Yesterday, 6:45 PM",
      status: "Completed",
      details: "126 vehicles tracked • Moderate flow"
    }
  ];

  const trendSeries = [...gpsObs].slice(0, 14).reverse();

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Activity &amp; GPS Traffic History</h2>
        <p className="text-sm text-slate-600 mt-1">
          Recent route searches, media analysis runs, and timestamped GPS traffic observations.
        </p>
      </div>

      {/* GPS Traffic History & Trends Section */}
      <div className="app-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
              <LocateFixed className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">GPS Traffic History &amp; Trends</h3>
              <p className="text-xs text-slate-500">
                Historical observations saved from Automatic GPS Monitoring (separate from live traffic).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
                aria-label="Filter GPS observations by date"
              />
            </div>
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => loadGpsHistory(dateFilter)}
              disabled={loadingGps}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-center space-x-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingGps ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {gpsErr && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {gpsErr}
          </div>
        )}

        {/* Latest vs Previous Comparison */}
        {latestObs && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Latest Observation</span>
              <span className="text-sm font-extrabold text-slate-900 mt-0.5 block truncate">{latestObs.road_name}</span>
              <span className="text-[11px] text-slate-500 font-mono">
                {latestObs.current_speed_kmh ?? '—'} km/h · {latestObs.congestion_percentage ?? 0}% congestion
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Previous Observation</span>
              <span className="text-sm font-extrabold text-slate-900 mt-0.5 block truncate">
                {prevObs ? prevObs.road_name : 'No prior observation'}
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {prevObs ? `${prevObs.current_speed_kmh ?? '—'} km/h · ${prevObs.congestion_percentage ?? 0}% congestion` : '—'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
              <span className="text-blue-700 font-medium flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Speed Change vs Previous</span>
              </span>
              <span className="text-base font-extrabold text-blue-950 font-mono mt-0.5 block">
                {speedDelta != null ? `${speedDelta > 0 ? '+' : ''}${speedDelta} km/h` : '—'}
              </span>
              <span className="text-[11px] text-blue-700">
                {gpsObs.length} saved observation{gpsObs.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        )}

        {/* Simple Congestion Trend Bar Chart */}
        {trendSeries.length > 0 && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                Saved Congestion Trend (%)
              </span>
              <span className="text-[11px] text-slate-500 font-mono">Oldest &rarr; Latest</span>
            </div>
            <div className="flex items-end gap-1.5 h-20 pt-2">
              {trendSeries.map((obs) => {
                const pct = obs.congestion_percentage ?? 0;
                const hPct = Math.min(100, Math.max(12, Math.round(pct)));
                const barColor =
                  obs.traffic_condition === 'SEVERE'
                    ? 'bg-red-500'
                    : obs.traffic_condition === 'HIGH'
                    ? 'bg-orange-500'
                    : obs.traffic_condition === 'MODERATE'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
                return (
                  <div key={obs.id} className="flex-1 flex flex-col items-center group relative">
                    <div
                      className={`w-full rounded-t ${barColor} transition-all`}
                      style={{ height: `${hPct}%` }}
                      title={`${obs.road_name}: ${pct}% (${obs.current_speed_kmh} km/h)`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved GPS Observations List */}
        {gpsObs.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
            {loadingGps
              ? 'Loading GPS traffic observations...'
              : 'No saved GPS traffic observations yet. Open the GPS page and start Automatic Traffic Monitoring to record live TomTom observations.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
            {gpsObs.map((obs) => (
              <div key={obs.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 transition">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{obs.road_name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getConditionBadge(obs.traffic_condition)}`}>
                      {obs.traffic_condition}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 font-mono">
                    Speed: {obs.current_speed_kmh ?? '—'} / {obs.free_flow_speed_kmh ?? '—'} km/h · Congestion: {obs.congestion_percentage ?? 0}% · ({obs.lat}, {obs.lng})
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Source: {obs.data_source} · {new Date(obs.observed_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start space-x-2 text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            This section shows timestamped observations captured during your Q-Drive GPS monitoring sessions (rate-limited to avoid duplicate entries) and is not a complete historical city traffic database.
          </span>
        </div>
      </div>

      {/* Existing Activity History */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Recent Route &amp; Media Activity</h3>
        {historyItems.map((item) => (
          <div key={item.id} className="app-card p-5 hover:border-slate-300 transition flex items-start justify-between">
            <div className="flex items-start space-x-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                item.type === 'ROUTE' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                item.type === 'PHOTO' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                'bg-purple-50 text-purple-600 border border-purple-100'
              }`}>
                {item.type === 'ROUTE' && <Navigation className="w-5 h-5 fill-current" />}
                {item.type === 'PHOTO' && <Camera className="w-5 h-5" />}
                {item.type === 'VIDEO' && <Video className="w-5 h-5" />}
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-500 font-medium">{item.details}</p>
                <span className="text-[11px] text-slate-400 font-mono block pt-0.5">{item.date}</span>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {item.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
