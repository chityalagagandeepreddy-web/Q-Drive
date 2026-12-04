import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MapPin, Loader2, SearchX, X, Navigation, Crosshair, CheckCircle2, AlertCircle,
  GraduationCap, Film, Bed, Camera, Building2, Train, Plane, Utensils, ShoppingBag, Fuel
} from 'lucide-react';
import { searchMapPlaces, getPlaceDetails } from '../../services/api';

/**
 * LocationSearchInput
 * Real-time location-biased autocomplete using Google Places API (New) + Place Details
 * (with OpenStreetMap Photon/Nominatim fallback).
 * Displays Place Name, Full Formatted Address, and Location Icon.
 */
export default function LocationSearchInput({
  value,
  onChange,
  onSelectLocation,
  onClearLocation,
  onUseGps,
  onApiStatus,
  isSelected = false,
  allowGps = false,
  biasCoords = null,
  placeholder = "Search any location, address or landmark",
  pinColor = "text-emerald-600",
  label,
  id,
}) {
  const [query, setQuery] = useState(value || '');
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [resolvingDetails, setResolvingDetails] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [noResults, setNoResults] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const debounceTimer = useRef(null);
  const abortRef = useRef(null);
  const latestQueryRef = useRef('');
  const cacheRef = useRef(new Map());
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  // Sync external value changes
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  // Close dropdown on click outside
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setHighlightIdx(-1);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchSuggestions = useCallback(async (q) => {
    const trimmed = (q || '').trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      setNoResults(false);
      setLoading(false);
      return;
    }

    latestQueryRef.current = trimmed;
    const cacheKey = `${trimmed.toLowerCase()}::${biasCoords?.lat?.toFixed(2) ?? 'in'},${biasCoords?.lng?.toFixed(2) ?? 'in'}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached && Date.now() - cached.ts < 60000) {
      setSuggestions(cached.results);
      setNoResults(cached.results.length === 0);
      setOpen(true);
      setLoading(false);
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setNoResults(false);
    setSearchError(null);

    try {
      const data = await searchMapPlaces(
        trimmed,
        biasCoords?.lat ?? null,
        biasCoords?.lng ?? null,
        abortRef.current.signal
      );
      if (latestQueryRef.current !== trimmed) return;

      const results = data?.results || [];
      cacheRef.current.set(cacheKey, { ts: Date.now(), results });

      onApiStatus?.({
        provider: data?.provider,
        googleStatus: data?.google_status,
        googleError: data?.google_error,
      });

      if (results.length > 0) {
        setSuggestions(results);
        setOpen(true);
        setNoResults(false);
      } else {
        setSuggestions([]);
        setNoResults(true);
        setOpen(true);
      }
    } catch (err) {
      if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
        if (latestQueryRef.current !== trimmed) return;
        setSuggestions([]);
        setNoResults(false);
        setSearchError(
          typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Internet connection lost. Check your connection and try again.'
            : 'Place search service temporarily unavailable. Please try again.'
        );
        setOpen(true);
      }
    } finally {
      if (latestQueryRef.current === trimmed) {
        setLoading(false);
      }
    }
  }, [biasCoords?.lat, biasCoords?.lng, onApiStatus]);

  const handleChange = (e) => {
    const q = e.target.value;
    setQuery(q);
    latestQueryRef.current = q.trim();
    onChange?.(q);
    onClearLocation?.();
    setHighlightIdx(-1);

    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchSuggestions(q);
    }, 300);
  };

  const handleSelect = async (item) => {
    setSuggestions([]);
    setOpen(false);
    setHighlightIdx(-1);
    setSearchError(null);

    if (item.source === 'GOOGLE_PLACES' && (item.lat == null || item.lng == null) && item.placeId) {
      setResolvingDetails(true);
      try {
        const details = await getPlaceDetails(item.placeId);
        if (details?.ok && details.lat != null && details.lng != null) {
          const displayLabel = details.formattedAddress || item.shortName;
          setQuery(displayLabel);
          onChange?.(displayLabel);
          onSelectLocation?.({
            placeId: details.placeId || item.placeId,
            primaryName: details.primaryName || item.primaryName,
            formattedAddress: details.formattedAddress || item.display_name,
            display_name: details.formattedAddress || item.display_name,
            shortName: displayLabel,
            lat: details.lat,
            lng: details.lng,
            source: 'GOOGLE_PLACES',
          });
          setResolvingDetails(false);
          return;
        }
        setSearchError(details?.error || 'Could not retrieve coordinates for this place.');
      } catch {
        setSearchError('Failed to fetch Google Place Details.');
      } finally {
        setResolvingDetails(false);
      }
      return;
    }

    const displayLabel = item.shortName || item.display_name;
    setQuery(displayLabel);
    onChange?.(displayLabel);
    onSelectLocation?.({
      placeId: item.placeId,
      primaryName: item.primaryName,
      formattedAddress: item.display_name,
      display_name: item.display_name,
      shortName: displayLabel,
      lat: item.lat,
      lng: item.lng,
      source: item.source || 'OPENSTREETMAP_FALLBACK',
    });
  };

  const handleClear = () => {
    setQuery('');
    onChange?.('');
    onClearLocation?.();
    setSuggestions([]);
    setOpen(false);
    setNoResults(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (!open && suggestions.length > 0) {
        setOpen(true);
        return;
      }
      e.preventDefault();
      setHighlightIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (highlightIdx >= 0 && suggestions[highlightIdx]) {
        e.preventDefault();
        handleSelect(suggestions[highlightIdx]);
      } else if (suggestions.length > 0) {
        e.preventDefault();
        handleSelect(suggestions[0]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setHighlightIdx(-1);
    }
  };

  const renderCategoryIcon = (item) => {
    const cls = (item.class || '').toLowerCase();
    const type = (item.type || '').toLowerCase();
    const cat = (item.category || '').toLowerCase();
    if (type === 'university' || type === 'college' || type === 'school' || cat.includes('university') || cat.includes('college')) {
      return <GraduationCap className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />;
    }
    if (type === 'cinema' || type === 'theatre' || cat.includes('theatre') || cat.includes('cinema')) {
      return <Film className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />;
    }
    if (type === 'hotel' || type === 'resort' || type === 'guest_house' || type === 'hostel' || type === 'motel' || cat.includes('hotel')) {
      return <Bed className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
    }
    if (cls === 'tourism' || cls === 'historic' || type === 'attraction' || type === 'museum' || type === 'viewpoint' || cat.includes('tourist')) {
      return <Camera className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />;
    }
    if (type === 'hospital' || type === 'clinic' || type === 'pharmacy' || cat.includes('hospital')) {
      return <Building2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
    }
    if (cls === 'railway' || type === 'station' || type === 'halt' || cat.includes('railway')) {
      return <Train className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />;
    }
    if (cls === 'aeroway' || type === 'aerodrome' || cat.includes('airport')) {
      return <Plane className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />;
    }
    if (type === 'restaurant' || type === 'cafe' || cat.includes('restaurant')) {
      return <Utensils className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />;
    }
    if (cls === 'shop' || type === 'mall' || type === 'department_store' || cat.includes('mall')) {
      return <ShoppingBag className="w-4 h-4 text-pink-600 shrink-0 mt-0.5" />;
    }
    if (type === 'fuel' || cat.includes('petrol')) {
      return <Fuel className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />;
    }
    return <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
          <span>{label}</span>
          {allowGps && onUseGps && (
            <button
              type="button"
              onClick={onUseGps}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
            >
              <Crosshair className="w-3.5 h-3.5 text-blue-600" />
              <span>Use current location</span>
            </button>
          )}
        </label>
      )}

      <div className="relative flex items-center">
        <MapPin className={`w-4 h-4 ${pinColor} absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10`} />

        <input
          ref={inputRef}
          id={id}
          type="text"
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-16 py-2.5 text-sm text-slate-900 font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition shadow-xs"
        />

        {/* Right side action buttons */}
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center space-x-1">
          {(loading || resolvingDetails) && (
            <Loader2 className="w-4 h-4 text-blue-500 animate-spin mr-1" />
          )}

          {isSelected && !loading && !resolvingDetails && (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mr-0.5" title="Valid place selected" />
          )}

          {query && !loading && !resolvingDetails && (
            <button 
              type="button" 
              onClick={handleClear} 
              className="text-slate-400 hover:text-slate-600 transition p-1 rounded-md"
              title="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {allowGps && onUseGps && (
            <button
              type="button"
              onClick={onUseGps}
              className="text-slate-500 hover:text-blue-600 p-1 rounded-md transition hover:bg-blue-50"
              title="Detect GPS location"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Autocomplete Dropdown List */}
      {open && (
        <div className="absolute z-50 w-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto ring-1 ring-black/5 divide-y divide-slate-100">
          {allowGps && onUseGps && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                onUseGps();
              }}
              className="w-full text-left flex items-center gap-3 px-3.5 py-2.5 bg-blue-50/70 hover:bg-blue-100/70 text-blue-900 transition border-b border-blue-100"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Navigation className="w-3.5 h-3.5 fill-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-blue-900">
                  Your current location
                </p>
                <p className="text-[11px] text-blue-700">
                  Accurate GPS coordinates from device
                </p>
              </div>
            </button>
          )}

          {searchError ? (
            <div className="flex items-center gap-2.5 px-4 py-3 text-xs text-red-700 bg-red-50/70">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{searchError}</span>
            </div>
          ) : noResults ? (
            <div className="flex items-center gap-2.5 px-4 py-3 text-sm text-slate-500 bg-slate-50/50">
              <SearchX className="w-4 h-4 text-slate-400 shrink-0" />
              <span>No locations found for "<strong>{query}</strong>"</span>
            </div>
          ) : (
            suggestions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(item);
                }}
                className={`w-full text-left flex items-start gap-3 px-3.5 py-2.5 transition cursor-pointer ${
                  highlightIdx === idx
                    ? 'bg-blue-50 text-blue-900'
                    : 'hover:bg-slate-50 text-slate-800'
                }`}
              >
                {renderCategoryIcon(item)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {item.primaryName}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.category && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                          {item.category}
                        </span>
                      )}
                      {item.distance_km != null && (
                        <span className="text-[11px] font-semibold text-slate-400">
                          {item.distance_km} km
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {item.subtitle || item.display_name}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
