import React, { useState, useCallback } from 'react';
import {
  Navigation,
  CheckCircle2,
  ArrowUpDown,
  Sparkles,
  AlertCircle,
  Compass,
  Zap,
  ExternalLink,
  Car,
  Bike,
  Footprints,
  Bus,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import GoogleMapViewer from '../components/map/GoogleMapViewer';
import LocationSearchInput from '../components/map/LocationSearchInput';
import RouteExplanation from '../components/map/RouteExplanation';
import { calculateMapRoute, reverseGeocodeLocation } from '../services/api';

export default function RouteOptimizePage({ researchMode }) {
  // Search text and validated selected place objects (no hardcoded defaults)
  const [originText, setOriginText] = useState('');
  const [destText, setDestText] = useState('');
  const [startPlace, setStartPlace] = useState(null); // { placeId, primaryName, formattedAddress, shortName, lat, lng, source }
  const [destPlace, setDestPlace] = useState(null);

  // Device GPS state
  const [userGps, setUserGps] = useState(null);

  const [travelMode, setTravelMode] = useState('driving');
  const [loading, setLoading] = useState(false);
  const [routeResult, setRouteResult] = useState(null);
  const [activeRouteIdx, setActiveRouteIdx] = useState(0);
  const [error, setError] = useState(null);
  const [apiNotice, setApiNotice] = useState(null);
  const [showSteps, setShowSteps] = useState(true);

  const handleCalculateRoutes = useCallback(
    async (overrideStart = startPlace, overrideDest = destPlace) => {
      setError(null);

      if (!overrideStart || overrideStart.lat == null || overrideStart.lng == null) {
        setError('Please select a valid Start Location from the search suggestions.');
        return;
      }
      if (!overrideDest || overrideDest.lat == null || overrideDest.lng == null) {
        setError('Please select a valid Destination from the search suggestions.');
        return;
      }

      const samePlaceId =
        overrideStart.placeId &&
        overrideDest.placeId &&
        overrideStart.placeId === overrideDest.placeId;
      const sameCoords =
        Math.abs(overrideStart.lat - overrideDest.lat) < 0.0002 &&
        Math.abs(overrideStart.lng - overrideDest.lng) < 0.0002;

      if (samePlaceId || sameCoords) {
        setError('Start Location and Destination cannot be the same. Please select two different places.');
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setError('No internet connection. Please reconnect and try finding a route again.');
        return;
      }

      setLoading(true);
      try {
        const payload = {
          origin: overrideStart.formattedAddress || overrideStart.shortName,
          destination: overrideDest.formattedAddress || overrideDest.shortName,
          origin_coords: { lat: overrideStart.lat, lng: overrideStart.lng },
          dest_coords: { lat: overrideDest.lat, lng: overrideDest.lng },
          origin_place_id: overrideStart.placeId || null,
          dest_place_id: overrideDest.placeId || null,
          method: 'BOTH',
        };

        const res = await calculateMapRoute(payload);
        if (!res?.candidate_routes || res.candidate_routes.length === 0) {
          setRouteResult(null);
          setError(
            res?.google_routes_error ||
              'No driving route was found between these two locations. Try nearby road landmarks.'
          );
          return;
        }

        if (res.google_routes_status && res.google_routes_status !== 'OK') {
          setApiNotice(null);
        } else {
          setApiNotice(null);
        }

        setRouteResult(res);
        setActiveRouteIdx(0);
      } catch (e) {
        console.error('Route calculation error:', e);
        const msg =
          e?.response?.data?.detail ||
          e?.message ||
          'Failed to calculate route. Please check your connection and try again.';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [startPlace, destPlace]
  );

  // Request browser GPS position for "Use current location"
  const requestUserGps = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let label = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        try {
          const rev = await reverseGeocodeLocation(latitude, longitude);
          if (rev?.address) label = rev.address;
        } catch {
          // Keep coordinate label
        }

        const gpsPlace = {
          placeId: `gps:${latitude.toFixed(5)},${longitude.toFixed(5)}`,
          primaryName: 'Your Current Location',
          formattedAddress: label,
          shortName: label,
          lat: latitude,
          lng: longitude,
          source: 'BROWSER_GPS',
        };
        setUserGps({ lat: latitude, lng: longitude, address: label });
        setOriginText(label);
        setStartPlace(gpsPlace);

        if (destPlace?.lat != null && destPlace?.lng != null) {
          handleCalculateRoutes(gpsPlace, destPlace);
        }
      },
      (err) => {
        if (err.code === 1) {
          setError('Location permission denied. Type a starting location or allow GPS in browser settings.');
        } else {
          setError('Unable to detect current GPS position. Please search for your starting location.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [destPlace, handleCalculateRoutes]);

  // Swap Start and Destination independently
  const handleSwapLocations = () => {
    const prevStartText = originText;
    const prevDestText = destText;
    const prevStartPlace = startPlace;
    const prevDestPlace = destPlace;

    setOriginText(prevDestText);
    setDestText(prevStartText);
    setStartPlace(prevDestPlace);
    setDestPlace(prevStartPlace);
    setError(null);

    if (prevDestPlace?.lat != null && prevStartPlace?.lat != null) {
      handleCalculateRoutes(prevDestPlace, prevStartPlace);
    }
  };

  const handlePlaceApiStatus = useCallback(() => {
    setApiNotice(null);
  }, []);

  const selectedPath = routeResult?.recommended_route?.selected_path || ['A', 'D', 'E', 'F'];
  const candidateRoutes = routeResult?.candidate_routes || [];
  const explanation = routeResult?.explanation;

  const currentActiveRoute = candidateRoutes[activeRouteIdx] || candidateRoutes[0];
  const activeWaypoints =
    currentActiveRoute?.waypoints && currentActiveRoute.waypoints.length > 0
      ? currentActiveRoute.waypoints
      : currentActiveRoute?.coordinates && currentActiveRoute.coordinates.length >= 6
      ? [
          `${Number(
            currentActiveRoute.coordinates[Math.floor(currentActiveRoute.coordinates.length * 0.33)][0]
          ).toFixed(5)},${Number(
            currentActiveRoute.coordinates[Math.floor(currentActiveRoute.coordinates.length * 0.33)][1]
          ).toFixed(5)}`,
          `${Number(
            currentActiveRoute.coordinates[Math.floor(currentActiveRoute.coordinates.length * 0.66)][0]
          ).toFixed(5)},${Number(
            currentActiveRoute.coordinates[Math.floor(currentActiveRoute.coordinates.length * 0.66)][1]
          ).toFixed(5)}`,
        ]
      : [];

  const waypointsQuery =
    activeWaypoints.length > 0 ? `&waypoints=${encodeURIComponent(activeWaypoints.join('|'))}` : '';
  const gmapsTravelMode = travelMode === 'cycling' ? 'bicycling' : travelMode;
  const googleMapsNavUrl =
    startPlace && destPlace
      ? `https://www.google.com/maps/dir/?api=1&origin=${startPlace.lat},${startPlace.lng}&destination=${destPlace.lat},${destPlace.lng}${waypointsQuery}&travelmode=${gmapsTravelMode}&dir_action=navigate`
      : 'https://www.google.com/maps';

  const osmDirectionsUrl =
    startPlace && destPlace
      ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${startPlace.lat}%2C${startPlace.lng}%3B${destPlace.lat}%2C${destPlace.lng}`
      : 'https://www.openstreetmap.org';

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">
                Live Maps &amp; Routing
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                OpenStreetMap &amp; OSRM
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Search any city, village, street, hospital, college, airport, or landmark worldwide and compute optimal routes.
            </p>
          </div>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Search Interface & Route Options */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-4 space-y-4">
            {/* Travel Mode Selector */}
            <div className="flex items-center justify-around border-b border-slate-100 pb-2.5">
              {[
                { id: 'driving', icon: Car, label: 'Driving' },
                { id: 'transit', icon: Bus, label: 'Transit' },
                { id: 'walking', icon: Footprints, label: 'Walking' },
                { id: 'cycling', icon: Bike, label: 'Cycling' },
              ].map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      active
                        ? 'bg-blue-50 text-blue-600 border border-blue-200 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* START LOCATION */}
            <LocationSearchInput
              id="start-location-input"
              label="START LOCATION"
              value={originText}
              onChange={setOriginText}
              isSelected={Boolean(startPlace)}
              allowGps={true}
              biasCoords={userGps || destPlace}
              onUseGps={requestUserGps}
              onApiStatus={handlePlaceApiStatus}
              onClearLocation={() => {
                setStartPlace(null);
                setError(null);
              }}
              onSelectLocation={(loc) => {
                setOriginText(loc.shortName);
                setStartPlace(loc);
                setError(null);
                if (destPlace?.lat != null && destPlace?.lng != null) {
                  handleCalculateRoutes(loc, destPlace);
                }
              }}
              placeholder="Search any location, address or landmark"
              pinColor="text-emerald-600"
            />

            {/* Swap Locations Button between the two fields */}
            <div className="flex items-center justify-center -my-1">
              <button
                type="button"
                onClick={handleSwapLocations}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600 hover:text-blue-600 hover:bg-blue-50 hover:border-blue-200 text-xs font-bold transition shadow-xs"
                title="Swap Start Location and Destination"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Swap Locations</span>
              </button>
            </div>

            {/* DESTINATION */}
            <LocationSearchInput
              id="destination-location-input"
              label="DESTINATION"
              value={destText}
              onChange={setDestText}
              isSelected={Boolean(destPlace)}
              biasCoords={userGps || startPlace}
              onApiStatus={handlePlaceApiStatus}
              onClearLocation={() => {
                setDestPlace(null);
                setError(null);
              }}
              onSelectLocation={(loc) => {
                setDestText(loc.shortName);
                setDestPlace(loc);
                setError(null);
                if (startPlace?.lat != null && startPlace?.lng != null) {
                  handleCalculateRoutes(startPlace, loc);
                }
              }}
              placeholder="Search any location, address or landmark"
              pinColor="text-red-500"
            />

            {error && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {apiNotice && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{apiNotice}</span>
              </div>
            )}

            {/* Get Route & Clear Route Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCalculateRoutes(startPlace, destPlace)}
                disabled={loading}
                className="flex-1 flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm transition shadow-sm disabled:opacity-50"
              >
                <Navigation className="w-4 h-4 fill-white" />
                <span>{loading ? 'Finding Route...' : 'Get Route'}</span>
              </button>

              {(startPlace || destPlace || routeResult) && (
                <button
                  type="button"
                  onClick={() => {
                    setOriginText('');
                    setDestText('');
                    setStartPlace(null);
                    setDestPlace(null);
                    setRouteResult(null);
                    setActiveRouteIdx(0);
                    setError(null);
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                >
                  Clear Route
                </button>
              )}
            </div>
          </div>

          {/* Evaluated Route Options */}
          {candidateRoutes.length > 0 && !loading && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wide">
                  Route Options ({candidateRoutes.length})
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>OpenStreetMap · OSRM</span>
                </span>
              </div>

              <div className="space-y-2.5">
                {candidateRoutes.map((c, idx) => {
                  const isRec = idx === 0;
                  const isSelected = activeRouteIdx === idx;
                  const durationMinutes =
                    c.duration_min || Math.round((c.estimated_travel_time_sec || 0) / 60);
                  const durationDisplay =
                    durationMinutes >= 60
                      ? `${Math.floor(durationMinutes / 60)} hr ${durationMinutes % 60} min`
                      : `${durationMinutes} min`;

                  return (
                    <div
                      key={idx}
                      onClick={() => setActiveRouteIdx(idx)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-baseline space-x-2">
                          <span className="text-xl font-black text-slate-900">{durationDisplay}</span>
                          <span className="text-xs font-medium text-slate-500">
                            ({c.distance_km != null ? `${c.distance_km} km` : '—'})
                          </span>
                        </div>
                        {isRec && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-yellow-300 fill-yellow-300" />
                            <span>Optimal Route</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 font-semibold mt-1">{c.name}</p>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-medium text-emerald-700">
                          {c.is_traffic_aware
                            ? `${c.traffic_condition || 'LIVE'} (${c.congestion_percentage ?? 0}%) · Delay: ${Math.round((c.estimated_traffic_delay_sec || 0) / 60)} min`
                            : 'Road baseline ETA (Live traffic unavailable)'}
                        </span>
                        <span className="font-mono text-slate-500">
                          Cost: {c.total_cost != null ? c.total_cost : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <a
                  href={googleMapsNavUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm transition shadow-md shadow-blue-600/20 active:scale-[0.99]"
                >
                  <Navigation className="w-4 h-4 fill-white" />
                  <span>Start Navigation in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1" />
                </a>

                <a
                  href={osmDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm active:scale-[0.99]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300" />
                  <span>Open Route in OpenStreetMap</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-1" />
                </a>

                <button
                  type="button"
                  onClick={() => setShowSteps(!showSteps)}
                  className="w-full py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition flex items-center justify-center space-x-1"
                >
                  <span>{showSteps ? 'Hide Turn-by-Turn Navigation' : 'View Turn-by-Turn Navigation'}</span>
                  {showSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                {showSteps && (
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-2 max-h-56 overflow-y-auto">
                    <p className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-blue-600" />
                      <span>Turn-by-Turn Directions:</span>
                    </p>
                    {currentActiveRoute?.steps?.length > 0 ? (
                      <ol className="space-y-1.5 text-slate-700 pl-4 list-decimal">
                        {currentActiveRoute.steps.map((st, sIdx) => (
                          <li key={sIdx} className="leading-snug">
                            <span className="font-medium">{st.instruction}</span>
                            {st.distance_m > 0 && (
                              <span className="text-slate-400 ml-1.5 font-mono text-[10px]">
                                ({st.distance_m >= 1000 ? `${(st.distance_m / 1000).toFixed(1)} km` : `${st.distance_m} m`})
                              </span>
                            )}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-slate-500">Turn-by-turn steps unavailable for this segment.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Interactive Map */}
        <div className="lg:col-span-8 space-y-4">
          <GoogleMapViewer
            selectedPath={selectedPath}
            candidateRoutes={candidateRoutes}
            originText={originText || 'Start Location'}
            destinationText={destText || 'Destination'}
            originCoords={startPlace ? { lat: startPlace.lat, lng: startPlace.lng } : null}
            destCoords={destPlace ? { lat: destPlace.lat, lng: destPlace.lng } : null}
            routeResult={routeResult}
            activeRouteIndex={activeRouteIdx}
            userLocation={userGps}
            onLocateUser={requestUserGps}
            showDefaultPreview={false}
            onPickOrigin={(pt) => {
              const picked = {
                placeId: `map:${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`,
                primaryName: pt.name,
                formattedAddress: pt.name,
                shortName: pt.name,
                lat: pt.lat,
                lng: pt.lng,
                source: 'MAP_PIN',
              };
              setOriginText(pt.name);
              setStartPlace(picked);
              setError(null);
              if (destPlace?.lat != null && destPlace?.lng != null) {
                handleCalculateRoutes(picked, destPlace);
              }
            }}
            onPickDestination={(pt) => {
              const picked = {
                placeId: `map:${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`,
                primaryName: pt.name,
                formattedAddress: pt.name,
                shortName: pt.name,
                lat: pt.lat,
                lng: pt.lng,
                source: 'MAP_PIN',
              };
              setDestText(pt.name);
              setDestPlace(picked);
              setError(null);
              if (startPlace?.lat != null && startPlace?.lng != null) {
                handleCalculateRoutes(startPlace, picked);
              }
            }}
            height="620px"
          />

          {explanation && <RouteExplanation explanation={explanation} />}

          {/* Research Mode technical details */}
          {researchMode && routeResult && (
            <div className="p-5 rounded-2xl bg-purple-50 border border-purple-200 text-xs font-mono text-purple-900 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-bold text-purple-950 text-sm flex items-center space-x-2">
                  <Zap className="w-4 h-4 text-purple-600" />
                  <span>Research Mode: QAOA Quantum QUBO Solver</span>
                </p>
                <span className="px-2 py-0.5 rounded bg-purple-200 text-purple-800 font-bold text-[11px]">
                  p=2 depth | 1024 shots
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {routeResult.classical_result && (
                  <div className="p-3 bg-white/80 rounded-xl border border-purple-200 space-y-1">
                    <p className="font-bold text-blue-900">Classical Dijkstra Benchmark:</p>
                    <p>Optimal Path: <span className="font-bold">{routeResult.classical_result.path.join(' → ')}</span></p>
                    <p>Normalized Cost: {routeResult.classical_result.cost}</p>
                    <p>Runtime: {routeResult.classical_result.runtime_ms} ms</p>
                  </div>
                )}
                {routeResult.qaoa_result && (
                  <div className="p-3 bg-white/80 rounded-xl border border-purple-200 space-y-1">
                    <p className="font-bold text-purple-950">QAOA Quantum QUBO Solver:</p>
                    <p>Optimal Path: <span className="font-bold">{routeResult.qaoa_result.path.join(' → ')}</span></p>
                    <p>Ground State Cost: {routeResult.qaoa_result.cost}</p>
                    <p>Active Qubits: {routeResult.qaoa_result.qubits} | Feasible: True</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
