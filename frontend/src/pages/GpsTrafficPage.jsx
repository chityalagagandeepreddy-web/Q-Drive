import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LocateFixed,
  RefreshCw,
  Play,
  Pause,
  Square,
  MapPin,
  Clock,
  Activity,
  AlertTriangle,
  ShieldCheck,
  WifiOff,
  Compass,
  Navigation,
  Info,
  CheckCircle2,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import GpsMapView from '../components/gps/GpsMapView';
import LocationSearchInput from '../components/map/LocationSearchInput';
import { getGpsNearbyTraffic, getGpsRoadTraffic } from '../services/api';

const TRAFFIC_REFRESH_COOLDOWN_MS = 30000;
const MIN_MOVEMENT_FOR_AUTO_REFRESH_M = 150;
const AUTO_REFRESH_INTERVAL_MS = 90000;

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(Number(seconds))) return 'Unavailable';
  const sec = Math.round(Number(seconds));
  if (sec < 60) return `${sec} sec`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem > 0 ? `${mins} min ${rem} sec` : `${mins} min`;
}

function formatDistance(meters) {
  if (meters == null || Number.isNaN(Number(meters))) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function getConditionStyles(condition) {
  switch (condition) {
    case 'LOW':
      return {
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        card: 'border-emerald-200 bg-emerald-50/40',
        dot: 'bg-emerald-500',
        text: 'text-emerald-800',
      };
    case 'MODERATE':
      return {
        badge: 'bg-amber-100 text-amber-800 border-amber-300',
        card: 'border-amber-200 bg-amber-50/40',
        dot: 'bg-amber-500',
        text: 'text-amber-800',
      };
    case 'HIGH':
      return {
        badge: 'bg-orange-100 text-orange-800 border-orange-300',
        card: 'border-orange-200 bg-orange-50/40',
        dot: 'bg-orange-500',
        text: 'text-orange-800',
      };
    case 'SEVERE':
      return {
        badge: 'bg-red-100 text-red-800 border-red-300',
        card: 'border-red-200 bg-red-50/40',
        dot: 'bg-red-500',
        text: 'text-red-800',
      };
    default:
      return {
        badge: 'bg-slate-100 text-slate-700 border-slate-300',
        card: 'border-slate-200 bg-slate-50/70',
        dot: 'bg-slate-400',
        text: 'text-slate-700',
      };
  }
}

export default function GpsTrafficPage() {
  // Permission & tracking state
  const [permissionState, setPermissionState] = useState('checking'); // 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported'
  const [trackingActive, setTrackingActive] = useState(false);
  const [monitoringPaused, setMonitoringPaused] = useState(false);
  const [locationMode, setLocationMode] = useState('NONE'); // 'NONE' | 'GPS' | 'MANUAL'
  const [gpsStatusMsg, setGpsStatusMsg] = useState('Checking browser location permission...');
  const [gpsError, setGpsError] = useState(null);
  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);

  // Live dynamic GPS telemetry (never initialized with hardcoded coordinates)
  const [coords, setCoords] = useState(null); // { lat, lng }
  const [accuracy, setAccuracy] = useState(null);
  const [lastLocationUpdate, setLastLocationUpdate] = useState(null);

  // Traffic & nearby roads state
  const [trafficData, setTrafficData] = useState(null);
  const [trafficLoading, setTrafficLoading] = useState(false);
  const [trafficError, setTrafficError] = useState(null);
  const [lastTrafficUpdate, setLastTrafficUpdate] = useState(null);
  const [showTrafficLayer, setShowTrafficLayer] = useState(true);

  // Selected nearby road inspection
  const [selectedRoad, setSelectedRoad] = useState(null);
  const [selectedRoadDetails, setSelectedRoadDetails] = useState(null);
  const [roadLoading, setRoadLoading] = useState(false);

  // Manual fallback search
  const [manualQuery, setManualQuery] = useState('');
  const [showManualPicker, setShowManualPicker] = useState(false);

  // Refs for watchPosition and rate-limiting
  const watchIdRef = useRef(null);
  const lastTrafficCoordsRef = useRef(null);
  const lastTrafficFetchTimeRef = useRef(0);
  const inFlightTrafficRef = useRef(false);
  const coordsRef = useRef(null);
  coordsRef.current = coords;
  const pausedRef = useRef(false);
  pausedRef.current = monitoringPaused;

  // Listen to browser online/offline connectivity
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Fetch traffic & nearby roads with error retention
  const fetchTrafficForCoords = useCallback(async (lat, lng, { force = false } = {}) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTrafficError('Internet connection unavailable. Showing last available traffic result.');
      return;
    }

    const now = Date.now();
    const prev = lastTrafficCoordsRef.current;
    const elapsed = now - lastTrafficFetchTimeRef.current;
    const movedM = prev ? haversineMeters(prev.lat, prev.lng, lat, lng) : Infinity;

    if (inFlightTrafficRef.current) {
      return;
    }
    if (!force && prev && movedM < MIN_MOVEMENT_FOR_AUTO_REFRESH_M && elapsed < TRAFFIC_REFRESH_COOLDOWN_MS) {
      return;
    }

    inFlightTrafficRef.current = true;
    lastTrafficCoordsRef.current = { lat, lng };
    lastTrafficFetchTimeRef.current = now;
    setTrafficLoading(true);
    setTrafficError(null);

    try {
      const data = await getGpsNearbyTraffic(lat, lng);
      setTrafficData((prevData) => {
        // Retain prior discovered roads at the same location if an upstream rate limit caused an empty list
        if (
          data?.nearby_roads?.length === 0 &&
          prevData?.nearby_roads?.length > 0 &&
          movedM < 200
        ) {
          return { ...data, nearby_roads: prevData.nearby_roads };
        }
        return data;
      });
      setLastTrafficUpdate(new Date());

      if (data?.nearby_roads?.length > 0) {
        setSelectedRoad((curr) => curr || data.nearby_roads[0]);
      }
    } catch (err) {
      console.error('[Q-DRIVE GPS] Traffic refresh failed:', err);
      lastTrafficCoordsRef.current = prev;
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        'Unable to refresh traffic information right now.';
      setTrafficError(`${msg} Retaining last available traffic information.`);
    } finally {
      inFlightTrafficRef.current = false;
      setTrafficLoading(false);
    }
  }, []);

  const stopGpsTracking = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTrackingActive(false);
    setMonitoringPaused(false);
    setGpsStatusMsg((prev) =>
      locationMode === 'MANUAL' ? prev : 'Monitoring stopped by user.'
    );
  }, [locationMode]);

  const pauseGpsMonitoring = useCallback(() => {
    setMonitoringPaused(true);
    setGpsStatusMsg('Automatic monitoring paused');
  }, []);

  const resumeGpsMonitoring = useCallback(() => {
    setMonitoringPaused(false);
    setGpsStatusMsg('Automatic GPS monitoring active');
    if (coordsRef.current) {
      fetchTrafficForCoords(coordsRef.current.lat, coordsRef.current.lng, { force: true });
    }
  }, [fetchTrafficForCoords]);

  const handleGeolocationSuccess = useCallback(
    (position, triggerTraffic = true) => {
      const { latitude, longitude, accuracy: posAccuracy } = position.coords;
      const nextCoords = { lat: latitude, lng: longitude };
      setCoords(nextCoords);
      setAccuracy(posAccuracy != null ? Math.round(posAccuracy) : null);
      setLastLocationUpdate(new Date(position.timestamp || Date.now()));
      setPermissionState('granted');
      setLocationMode('GPS');
      setGpsError(null);
      if (!pausedRef.current) {
        setGpsStatusMsg('Automatic GPS monitoring active');
      }

      if (triggerTraffic && !pausedRef.current) {
        fetchTrafficForCoords(latitude, longitude, { force: !lastTrafficCoordsRef.current });
      }
    },
    [fetchTrafficForCoords]
  );

  const handleGeolocationError = useCallback(
    (error) => {
      stopGpsTracking();
      if (!error) {
        setGpsError('Unable to determine your location.');
        return;
      }
      if (error.code === 1) {
        // PERMISSION_DENIED
        setPermissionState('denied');
        setGpsStatusMsg('Location permission denied');
        setGpsError(
          'Location access was denied. Q-Drive needs GPS permission to monitor nearby traffic around you. You can retry permission after allowing location in your browser settings, or select a location manually.'
        );
      } else if (error.code === 2) {
        // POSITION_UNAVAILABLE
        setGpsStatusMsg('Location services unavailable');
        setGpsError(
          'Your device could not determine its position. Please ensure Location Services / GPS is turned on, or choose a location manually.'
        );
      } else if (error.code === 3) {
        // TIMEOUT
        setGpsStatusMsg('GPS request timed out');
        setGpsError(
          'GPS signal took too long to respond. Move near a window or retry location detection.'
        );
      } else {
        setGpsStatusMsg('GPS error');
        setGpsError(error.message || 'An unexpected GPS error occurred.');
      }
    },
    [stopGpsTracking]
  );

  const startGpsTracking = useCallback(
    (isExplicitUserRetry = false) => {
      if (!navigator.geolocation) {
        setPermissionState('unsupported');
        setGpsError('Geolocation is not supported by this browser. Please select a location manually.');
        return;
      }

      if (permissionState === 'denied' && !isExplicitUserRetry) {
        return;
      }

      setGpsError(null);
      setGpsStatusMsg('Acquiring live GPS fix...');

      // Clear existing watch before starting a new one
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          handleGeolocationSuccess(pos, true);
          // Start continuous watch for live movement updates
          const id = navigator.geolocation.watchPosition(
            (watchPos) => handleGeolocationSuccess(watchPos, true),
            (watchErr) => handleGeolocationError(watchErr),
            {
              enableHighAccuracy: true,
              maximumAge: 10000,
              timeout: 15000,
            }
          );
          watchIdRef.current = id;
          setTrackingActive(true);
        },
        (err) => {
          // If high accuracy timed out, retry once with standard accuracy
          if (err.code === 3) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                handleGeolocationSuccess(pos, true);
                const id = navigator.geolocation.watchPosition(
                  (watchPos) => handleGeolocationSuccess(watchPos, true),
                  (watchErr) => handleGeolocationError(watchErr),
                  { enableHighAccuracy: false, maximumAge: 20000, timeout: 20000 }
                );
                watchIdRef.current = id;
                setTrackingActive(true);
              },
              (fallbackErr) => handleGeolocationError(fallbackErr),
              { enableHighAccuracy: false, timeout: 15000 }
            );
            return;
          }
          handleGeolocationError(err);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 12000,
        }
      );
    },
    [permissionState, handleGeolocationSuccess, handleGeolocationError]
  );

  const handleRefreshMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    if (permissionState === 'denied') {
      setGpsError(
        'Location permission is currently blocked by the browser. Please allow location access in site settings and click Retry Permission.'
      );
      return;
    }
    setGpsError(null);
    setGpsStatusMsg('Refreshing GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy: posAcc } = pos.coords;
        setCoords({ lat: latitude, lng: longitude });
        setAccuracy(posAcc != null ? Math.round(posAcc) : null);
        setLastLocationUpdate(new Date(pos.timestamp || Date.now()));
        setLocationMode('GPS');
        setGpsStatusMsg(trackingActive ? 'Live GPS location active' : 'Location refreshed');
        fetchTrafficForCoords(latitude, longitude, { force: true });
      },
      (err) => handleGeolocationError(err),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }
    );
  };

  // Automatic permission check on page entry (never spams if already denied)
  useEffect(() => {
    let mounted = true;

    async function initPermissionCheck() {
      if (!navigator.geolocation) {
        if (mounted) {
          setPermissionState('unsupported');
          setGpsStatusMsg('Geolocation unsupported');
          setGpsError('Browser geolocation is unavailable. You can manually select a location below.');
        }
        return;
      }

      if (navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({ name: 'geolocation' });
          if (!mounted) return;
          setPermissionState(status.state);

          status.onchange = () => {
            if (!mounted) return;
            setPermissionState(status.state);
            if (status.state === 'denied') {
              stopGpsTracking();
            }
          };

          if (status.state === 'granted') {
            startGpsTracking(false);
          } else if (status.state === 'denied') {
            setGpsStatusMsg('Location permission denied');
            setGpsError(
              'Location access is currently denied in your browser. Grant permission in browser settings to use automatic GPS monitoring, or choose a location manually.'
            );
          } else {
            // 'prompt': request once with explanation if not already prompted this session
            setGpsStatusMsg('Location permission needed');
            if (!sessionStorage.getItem('qdrive_gps_prompted')) {
              sessionStorage.setItem('qdrive_gps_prompted', '1');
              startGpsTracking(false);
            }
          }
          return;
        } catch {
          // Permissions API query failed; fall through
        }
      }

      // Fallback when Permissions API is unavailable
      if (mounted) {
        setPermissionState('prompt');
        setGpsStatusMsg('Ready to request GPS access');
        if (!sessionStorage.getItem('qdrive_gps_prompted')) {
          sessionStorage.setItem('qdrive_gps_prompted', '1');
          startGpsTracking(false);
        }
      }
    }

    initPermissionCheck();

    return () => {
      mounted = false;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Periodic background traffic refresh while monitoring is active and not paused (90s interval)
  const hasCoords = Boolean(coords);
  useEffect(() => {
    if (!trackingActive || monitoringPaused || !hasCoords) return;
    const timer = setInterval(() => {
      if (coordsRef.current) {
        fetchTrafficForCoords(coordsRef.current.lat, coordsRef.current.lng, { force: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [trackingActive, monitoringPaused, hasCoords, fetchTrafficForCoords]);

  // Select a nearby road to inspect its specific traffic status
  const handleSelectRoad = useCallback(
    async (road) => {
      setSelectedRoad(road);
      if (!coords) return;

      setRoadLoading(true);
      try {
        const res = await getGpsRoadTraffic(coords.lat, coords.lng, road);
        setSelectedRoadDetails(res);
      } catch (err) {
        setSelectedRoadDetails({
          road_name: road.road_name,
          traffic_data_available: false,
          traffic_condition: 'UNAVAILABLE',
          status_message: err?.message || 'Could not inspect this road segment.',
        });
      } finally {
        setRoadLoading(false);
      }
    },
    [coords]
  );

  // Manual fallback selection
  const handleSelectManualLocation = (loc) => {
    stopGpsTracking();
    setCoords({ lat: loc.lat, lng: loc.lng });
    setAccuracy(null);
    setLastLocationUpdate(new Date());
    setLocationMode('MANUAL');
    setGpsError(null);
    setSelectedRoad(null);
    setSelectedRoadDetails(null);
    setGpsStatusMsg(`Manual location: ${loc.shortName}`);
    fetchTrafficForCoords(loc.lat, loc.lng, { force: true });
  };

  const primaryTraffic = trafficData?.primary_traffic;
  const condition = primaryTraffic?.traffic_condition || 'UNAVAILABLE';
  const styles = getConditionStyles(condition);
  const nearbyRoads = trafficData?.nearby_roads || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
              <LocateFixed className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
                Q-Drive GPS Traffic Monitoring
              </h1>
              <p className="text-sm text-slate-600">
                Monitor your current location and understand nearby traffic conditions in real time.
              </p>
            </div>
          </div>
        </div>

        {/* Tracking Status Pill + Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
              trackingActive && !monitoringPaused
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : monitoringPaused
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : permissionState === 'denied'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                trackingActive && !monitoringPaused
                  ? 'bg-emerald-500 animate-pulse'
                  : monitoringPaused
                  ? 'bg-amber-500'
                  : permissionState === 'denied'
                  ? 'bg-red-500'
                  : 'bg-slate-400'
              }`}
            />
            <span>
              {trackingActive && !monitoringPaused
                ? 'Automatic Monitoring Active'
                : monitoringPaused
                ? 'Monitoring Paused'
                : gpsStatusMsg}
            </span>
          </span>

          {!trackingActive ? (
            <button
              type="button"
              onClick={() => startGpsTracking(true)}
              disabled={permissionState === 'unsupported'}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition flex items-center space-x-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start Automatic Traffic Monitoring</span>
            </button>
          ) : (
            <>
              {!monitoringPaused ? (
                <button
                  type="button"
                  onClick={pauseGpsMonitoring}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition flex items-center space-x-1.5"
                >
                  <Pause className="w-3.5 h-3.5 fill-white" />
                  <span>Pause Monitoring</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeGpsMonitoring}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition flex items-center space-x-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Resume Monitoring</span>
                </button>
              )}
              <button
                type="button"
                onClick={stopGpsTracking}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition flex items-center space-x-1.5"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>Stop Monitoring</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleRefreshMyLocation}
            disabled={permissionState === 'unsupported'}
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition flex items-center space-x-1.5 disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Location</span>
          </button>

          <button
            type="button"
            onClick={() => coords && fetchTrafficForCoords(coords.lat, coords.lng, { force: true })}
            disabled={!coords || trafficLoading}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-xs transition flex items-center space-x-1.5 disabled:opacity-50"
          >
            <Activity className={`w-3.5 h-3.5 text-brand-600 ${trafficLoading ? 'animate-spin' : ''}`} />
            <span>{trafficLoading ? 'Refreshing...' : 'Refresh Traffic Information'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowManualPicker((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-xs transition flex items-center space-x-1.5"
          >
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <span>{showManualPicker ? 'Close Manual Search' : 'Manual Location'}</span>
          </button>
        </div>
      </div>

      {/* Standalone Manual Location Search (when toggled from header) */}
      {showManualPicker && permissionState === 'granted' && !gpsError && (
        <div className="app-card p-4 max-w-xl">
          <LocationSearchInput
            id="gps-manual-location-header"
            label="Switch to Manual Location"
            value={manualQuery}
            onChange={setManualQuery}
            onSelectLocation={handleSelectManualLocation}
            placeholder="Search any city, street, or area..."
            pinColor="text-brand-600"
          />
        </div>
      )}

      {/* Offline Warning */}
      {isOffline && (
        <div className="flex items-center space-x-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          <WifiOff className="w-4 h-4 text-red-600 shrink-0" />
          <span>You appear to be offline. Live map tiles and traffic updates will resume once internet connectivity returns.</span>
        </div>
      )}

      {/* Low GPS Accuracy or No Identifiable Road Notice */}
      {locationMode === 'GPS' && accuracy != null && accuracy > 500 && (
        <div className="flex items-center space-x-3 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            GPS accuracy is currently low (±{accuracy} m). Road segment identification may reflect a broader area until a finer GPS fix is acquired.
          </span>
        </div>
      )}

      {trafficData && trafficData.road_identifiable === false && (
        <div className="flex items-center space-x-3 px-4 py-3 rounded-2xl bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold">
          <Info className="w-4 h-4 text-slate-600 shrink-0" />
          <span>
            No identifiable road segment was found within 500 m of your coordinates. Move closer to a mapped road or select a location manually.
          </span>
        </div>
      )}

      {/* Permission Explanation / Prompt / Denied Banner */}
      {(permissionState === 'prompt' || permissionState === 'denied' || gpsError) && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            permissionState === 'denied' || gpsError
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-blue-50 border-blue-200 text-blue-950'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start space-x-3 max-w-3xl">
              {permissionState === 'denied' || gpsError ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <h2 className="text-sm font-bold">
                  {permissionState === 'denied'
                    ? 'Location Access Required for GPS Monitoring'
                    : gpsError
                    ? 'GPS Location Notice'
                    : 'Allow Location Permission for Live GPS Monitoring'}
                </h2>
                <p className="text-xs leading-relaxed opacity-90">
                  {gpsError ||
                    'Q-Drive requests your browser GPS location only to center the map on your current position and analyze traffic on nearby roads. Your precise coordinates are not permanently stored.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => startGpsTracking(true)}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-xs"
              >
                {permissionState === 'denied' ? 'Retry Permission' : 'Allow GPS & Start Tracking'}
              </button>
              <button
                type="button"
                onClick={() => setShowManualPicker((v) => !v)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold transition"
              >
                {showManualPicker ? 'Hide Manual Selector' : 'Select Location Manually'}
              </button>
            </div>
          </div>

          {showManualPicker && (
            <div className="pt-2 border-t border-black/10 max-w-xl">
              <LocationSearchInput
                id="gps-manual-location"
                label="Manual Location Fallback (when GPS is unavailable)"
                value={manualQuery}
                onChange={setManualQuery}
                onSelectLocation={handleSelectManualLocation}
                placeholder="Search any city, street, or area..."
                pinColor="text-brand-600"
              />
            </div>
          )}
        </div>
      )}

      {/* 6 Required Telemetry Information Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Current Location */}
        <div className="app-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Current Location</span>
            <MapPin className="w-4 h-4 text-brand-600" />
          </div>
          <p className="text-sm font-bold text-slate-900 line-clamp-2 min-h-[2.5rem]">
            {trafficData?.current_location_name ||
              (coords ? 'Resolving street address...' : 'Waiting for GPS permission')}
          </p>
          <p className="text-[11px] text-slate-500">
            {locationMode === 'MANUAL'
              ? 'Manual location selected'
              : trafficData?.geocoding_provider || 'Dynamic browser geolocation'}
          </p>
        </div>

        {/* Card 2: Latitude */}
        <div className="app-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Latitude</span>
            <Compass className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono">
            {coords ? `${coords.lat.toFixed(6)}°` : '—'}
          </p>
          <p className="text-[11px] text-slate-500">WGS84 North / South coordinate</p>
        </div>

        {/* Card 3: Longitude */}
        <div className="app-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Longitude</span>
            <Compass className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono">
            {coords ? `${coords.lng.toFixed(6)}°` : '—'}
          </p>
          <p className="text-[11px] text-slate-500">WGS84 East / West coordinate</p>
        </div>

        {/* Card 4: Location Accuracy */}
        <div className="app-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Location Accuracy</span>
            <LocateFixed className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono">
            {locationMode === 'MANUAL'
              ? 'Manual'
              : accuracy != null
              ? `± ${accuracy} m`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-500">
            {accuracy == null
              ? 'Accuracy radius reported by device'
              : accuracy <= 30
              ? 'High-precision GPS fix'
              : accuracy <= 150
              ? 'Moderate network/GPS fix'
              : 'Approximate Wi-Fi/IP location'}
          </p>
        </div>

        {/* Card 5: Current Traffic Condition */}
        <div className={`app-card p-4 space-y-1.5 border ${styles.card}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Current Traffic Condition</span>
            <Activity className="w-4 h-4 text-slate-600" />
          </div>
          <div className="flex items-center space-x-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${styles.badge}`}>
              {primaryTraffic?.traffic_condition_label || 'UNAVAILABLE'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 line-clamp-2">
            {primaryTraffic?.road_name
              ? `Nearest road: ${primaryTraffic.road_name}`
              : 'Awaiting coordinates for nearby analysis'}
          </p>
        </div>

        {/* Card 6: Last Location Update */}
        <div className="app-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Last Location Update</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono">
            {lastLocationUpdate ? lastLocationUpdate.toLocaleTimeString() : '—'}
          </p>
          <p className="text-[11px] text-slate-500">
            {lastLocationUpdate ? lastLocationUpdate.toLocaleDateString() : 'Not yet acquired'}
          </p>
        </div>
      </div>

      {/* Main Content: Map + Prominent Traffic Condition Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Large Interactive OpenStreetMap Area */}
        <div className="lg:col-span-7 space-y-3">
          <GpsMapView
            coords={coords}
            accuracy={accuracy}
            locationName={trafficData?.current_location_name}
            nearbyRoads={nearbyRoads}
            selectedRoad={selectedRoad}
            activeTraffic={selectedRoadDetails || primaryTraffic}
            onSelectRoad={handleSelectRoad}
          />
        </div>

        {/* Prominent Nearby Traffic Condition Analysis Card */}
        <div className="lg:col-span-5 space-y-4">
          <div className={`app-card p-5 space-y-4 border-2 ${styles.card}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Traffic Information · {primaryTraffic?.road_name ? 'Current Road' : 'Corridor'}
                </p>
                <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {primaryTraffic?.road_name || 'Nearest Road Corridor'}
                </h2>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border shrink-0 ${styles.badge}`}>
                {primaryTraffic?.traffic_condition_label || 'UNAVAILABLE'}
              </span>
            </div>

            {trafficError && (
              <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                {trafficError}
              </div>
            )}

            <p className="text-xs text-slate-700 leading-relaxed bg-white/80 p-3 rounded-xl border border-slate-200">
              {primaryTraffic?.interpretation ||
                'Click Start Automatic Traffic Monitoring or select a location to identify your road and check available traffic information.'}
            </p>

            {/* Detailed Road & Traffic Metrics with Provenance Labels */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium">Current Speed</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                    primaryTraffic?.current_speed_kmh != null
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {primaryTraffic?.current_speed_kmh != null ? 'TomTom Live' : 'Unavailable'}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.current_speed_kmh != null
                    ? `${primaryTraffic.current_speed_kmh} km/h`
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium">Free Flow Speed</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                    primaryTraffic?.free_flow_speed_kmh != null
                      ? primaryTraffic?.traffic_data_available ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {primaryTraffic?.free_flow_speed_kmh != null
                      ? primaryTraffic?.traffic_data_available ? 'TomTom' : 'OSRM'
                      : 'Unavailable'}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.free_flow_speed_kmh != null
                    ? `${primaryTraffic.free_flow_speed_kmh} km/h`
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block font-medium">Current Travel Time</span>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.traffic_data_available
                    ? formatDuration(primaryTraffic?.traffic_aware_travel_time_sec)
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block font-medium">Free Flow Travel Time</span>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.normal_travel_time_sec != null
                    ? formatDuration(primaryTraffic.normal_travel_time_sec)
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium">Congestion %</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                    primaryTraffic?.congestion_percentage != null ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {primaryTraffic?.congestion_percentage != null ? 'Q-Drive' : 'Unavailable'}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.congestion_percentage != null
                    ? `${primaryTraffic.congestion_percentage}%`
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block font-medium">Estimated Delay</span>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.traffic_data_available
                    ? formatDuration(primaryTraffic?.estimated_traffic_delay_sec)
                    : 'Unavailable'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block font-medium">Confidence / Closure</span>
                <span className="text-xs font-extrabold text-slate-900 mt-1 block">
                  {primaryTraffic?.confidence != null
                    ? `${Math.round(primaryTraffic.confidence * 100)}%`
                    : '—'}
                  {' · '}
                  {primaryTraffic?.road_closure === true
                    ? 'Closed'
                    : primaryTraffic?.road_closure === false
                    ? 'Open'
                    : 'Unknown'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 block font-medium">Last Updated</span>
                <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                  {lastTrafficUpdate ? lastTrafficUpdate.toLocaleTimeString() : '—'}
                </span>
              </div>

              <div className="col-span-2 bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Traffic Data Source</span>
                <span className="text-xs font-extrabold text-slate-900">
                  {primaryTraffic?.provider || 'OpenStreetMap / OSRM'}
                </span>
              </div>
            </div>

            {/* Live Traffic Provider / Unavailable Notice */}
            {primaryTraffic && !primaryTraffic.traffic_data_available && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Live traffic information currently unavailable.</span>
                </p>
                <p className="text-[11px] leading-relaxed">
                  {primaryTraffic.status_message ||
                    'Configure TOMTOM_API_KEY in backend/.env to retrieve live traffic speed and delay.'}
                </p>
              </div>
            )}

            <div className="p-3 rounded-xl bg-white/90 border border-slate-200 text-[11px] text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Classification Thresholds &amp; Honesty Note</p>
              <p>
                LOW: &le;10% &amp; &le;1m delay · MODERATE: &le;30% or &le;3m · HIGH: &le;60% or &le;7m · SEVERE: &gt;60% or &gt;7m.
              </p>
              <p className="text-slate-500">
                GPS coordinates alone cannot detect exact vehicle counts. Use Q-Drive Photo/Video Analysis for camera-based YOLO vehicle detection.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Nearby Roads & Selected Road Inspector */}
      <div className="app-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <RouteIcon className="w-5 h-5 text-brand-600" />
              <span>Nearby Roads &amp; Traffic Information</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real roads discovered around your GPS coordinates. Select any road to inspect its available traffic status.
            </p>
          </div>
          {nearbyRoads.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {nearbyRoads.length} real nearby roads found
            </span>
          )}
        </div>

        {nearbyRoads.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
            {coords
              ? trafficLoading
                ? 'Discovering nearby roads around your location...'
                : 'No named nearby roads were returned for this location yet.'
              : 'Grant GPS location permission or select a manual location to view nearby roads.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Road list */}
            <div className="lg:col-span-7 divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
              {nearbyRoads.map((road) => {
                const isSelected = selectedRoad?.road_id === road.road_id;
                return (
                  <button
                    key={road.road_id}
                    type="button"
                    onClick={() => handleSelectRoad(road)}
                    className={`w-full text-left p-4 flex items-center justify-between gap-3 transition ${
                      isSelected ? 'bg-brand-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{road.road_name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {road.road_type} · {formatDistance(road.distance_from_user_m)} away
                      </p>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          getConditionStyles(road.traffic_condition).badge
                        }`}
                      >
                        {road.traffic_condition_label || 'Select to check'}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        {road.traffic_aware_travel_time_sec != null
                          ? `Traffic ETA: ${formatDuration(road.traffic_aware_travel_time_sec)}`
                          : road.normal_travel_time_sec != null
                          ? `Baseline: ${formatDuration(road.normal_travel_time_sec)}`
                          : 'Tap to inspect'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Road Details Card */}
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Selected Road Details
                </span>
                {roadLoading && <RefreshCw className="w-4 h-4 text-brand-600 animate-spin" />}
              </div>

              {selectedRoad ? (
                <>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">{selectedRoad.road_name}</h3>
                    <p className="text-xs text-slate-500">
                      {selectedRoad.road_type} · Distance from you: {formatDistance(selectedRoad.distance_from_user_m)}
                    </p>
                  </div>

                  {(() => {
                    const details =
                      selectedRoadDetails?.road_name === selectedRoad.road_name
                        ? selectedRoadDetails
                        : selectedRoad;
                    const cond = details.traffic_condition || 'UNAVAILABLE';
                    const cStyle = getConditionStyles(cond);

                    return (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-600 font-medium">Road Status</span>
                          <span className={`px-2.5 py-0.5 rounded-full font-bold border ${cStyle.badge}`}>
                            {details.traffic_condition_label || 'OSM ROAD READY'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-600 font-medium">Baseline Travel Time</span>
                          <span className="font-bold text-slate-900">
                            {formatDuration(details.normal_travel_time_sec)}
                          </span>
                        </div>
                        {details.traffic_data_available ? (
                          <>
                            <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-600 font-medium">Traffic-Aware Travel Time</span>
                              <span className="font-bold text-slate-900">
                                {formatDuration(details.traffic_aware_travel_time_sec)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-600 font-medium">Estimated Traffic Delay</span>
                              <span className="font-bold text-slate-900">
                                {formatDuration(details.estimated_traffic_delay_sec)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-600 font-medium">Road Segment Distance</span>
                              <span className="font-bold text-slate-900">
                                {details.probe_distance_m != null ? formatDistance(details.probe_distance_m) : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                              <span className="text-slate-600 font-medium">Expected Road Speed</span>
                              <span className="font-bold text-emerald-700">
                                {details.probe_distance_m && details.normal_travel_time_sec
                                  ? `${Math.round((details.probe_distance_m / 1000) / (details.normal_travel_time_sec / 3600))} km/h`
                                  : '—'}
                              </span>
                            </div>
                          </>
                        )}
                        {details.status_message && (
                          <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
                            {details.status_message}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </>
              ) : (
                <p className="text-xs text-slate-500">Select a road from the list to inspect available traffic details.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
