import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Plus,
  Minus,
  Layers,
  ExternalLink,
  MapPin,
} from 'lucide-react';

/**
 * GpsMapView
 * Displays the user's live GPS location, accuracy radius, and surrounding
 * real roads on an interactive OpenStreetMap (Leaflet) canvas with smooth pan,
 * zoom, Satellite/Roadmap toggle, and Recenter controls.
 */
export default function GpsMapView({
  coords,
  accuracy,
  locationName,
  nearbyRoads = [],
  selectedRoad = null,
  activeTraffic = null,
  onSelectRoad,
}) {
  const leafletDivRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletLayerGroupRef = useRef(null);
  const leafletTileLayerRef = useRef(null);

  const hasAutoCenteredRef = useRef(false);
  const lastCenteredKeyRef = useRef('');

  const [mapTheme, setMapTheme] = useState('ROADMAP'); // 'ROADMAP' | 'SATELLITE'

  const handleRecenter = useCallback(() => {
    if (!coords || !leafletMapRef.current) return;
    leafletMapRef.current.flyTo([coords.lat, coords.lng], 16, { duration: 0.6 });
  }, [coords]);

  const handleZoomIn = () => leafletMapRef.current?.zoomIn();
  const handleZoomOut = () => leafletMapRef.current?.zoomOut();

  // 1. Initialize Leaflet Map once
  useEffect(() => {
    if (!coords || !leafletDivRef.current) return;
    if (!leafletMapRef.current) {
      const map = L.map(leafletDivRef.current, {
        center: [coords.lat, coords.lng],
        zoom: 16,
        zoomControl: false,
        attributionControl: false,
      });
      leafletMapRef.current = map;
      leafletLayerGroupRef.current = L.layerGroup().addTo(map);
    }
  }, [Boolean(coords)]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Manage Tile Layer separately so location updates never flash tiles
  useEffect(() => {
    if (!leafletMapRef.current) return;
    const map = leafletMapRef.current;

    if (leafletTileLayerRef.current) {
      map.removeLayer(leafletTileLayerRef.current);
    }

    if (mapTheme === 'SATELLITE') {
      leafletTileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(map);
    } else {
      leafletTileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19, className: 'google-roadmap-tiles' }
      ).addTo(map);
    }
  }, [mapTheme, Boolean(coords)]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3. Render live GPS marker, accuracy circle, and clickable nearby roads
  useEffect(() => {
    if (!coords || !leafletMapRef.current || !leafletLayerGroupRef.current) return;

    const map = leafletMapRef.current;
    const layerGroup = leafletLayerGroupRef.current;
    layerGroup.clearLayers();

    const center = [coords.lat, coords.lng];

    if (accuracy && accuracy > 0) {
      L.circle(center, {
        radius: Math.min(accuracy, 2000),
        color: '#1a73e8',
        weight: 1.5,
        opacity: 0.4,
        fillColor: '#1a73e8',
        fillOpacity: 0.12,
      }).addTo(layerGroup);
    }

    const gpsDotHtml = `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <div class="google-gps-pulse" style="position:absolute;width:28px;height:28px;border-radius:50%;background:rgba(26,115,232,0.4);"></div>
        <div style="width:16px;height:16px;border-radius:50%;background:#1a73e8;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);z-index:2;"></div>
      </div>
    `;
    L.marker(center, {
      icon: L.divIcon({ html: gpsDotHtml, className: 'gps-user-dot', iconSize: [28, 28], iconAnchor: [14, 14] }),
      zIndexOffset: 1000,
    })
      .bindPopup(`<b>Your Current GPS Position</b><br/>${locationName || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}`)
      .addTo(layerGroup);

    // Highlight identified / selected road segment polyline
    const segmentGeom =
      (selectedRoad?.geometry && selectedRoad.geometry.length >= 2 ? selectedRoad.geometry : null) ||
      (activeTraffic?.geometry && activeTraffic.geometry.length >= 2 ? activeTraffic.geometry : null);

    if (segmentGeom) {
      const hasLiveTraffic = Boolean(activeTraffic?.traffic_data_available);
      const conditionColorMap = {
        LOW: '#16a34a',
        MODERATE: '#d97706',
        HIGH: '#ea580c',
        SEVERE: '#dc2626',
      };
      const lineColor = hasLiveTraffic
        ? conditionColorMap[activeTraffic?.traffic_condition] || '#2563eb'
        : '#2563eb';

      const roadTitle = selectedRoad?.road_name || activeTraffic?.road_name || 'Identified Road Segment';
      const trafficSummary = hasLiveTraffic
        ? `Condition: <b>${activeTraffic.traffic_condition_label}</b>` +
          (activeTraffic.current_speed_kmh != null ? `<br/>Speed: ${activeTraffic.current_speed_kmh} km/h` : '') +
          (activeTraffic.congestion_percentage != null ? `<br/>Congestion: ${activeTraffic.congestion_percentage}%` : '')
        : `Condition: <b>Live traffic data unavailable</b>` +
          (activeTraffic?.free_flow_speed_kmh != null ? `<br/>OSRM Baseline Speed: ${activeTraffic.free_flow_speed_kmh} km/h` : '');

      L.polyline(segmentGeom, {
        color: lineColor,
        weight: 6,
        opacity: 0.85,
        dashArray: hasLiveTraffic ? undefined : '8 6',
      })
        .bindPopup(`<b>${roadTitle}</b><br/>${trafficSummary}`)
        .addTo(layerGroup);
    }

    nearbyRoads.forEach((road) => {
      const isSelected = selectedRoad?.road_id === road.road_id;
      const pinColor = isSelected ? '#dc2626' : '#0284c7';
      const roadHtml = `
        <div style="width:${isSelected ? 18 : 13}px;height:${isSelected ? 18 : 13}px;border-radius:50%;background:${pinColor};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
      `;
      const marker = L.marker([road.lat, road.lng], {
        icon: L.divIcon({
          html: roadHtml,
          className: 'gps-road-pin',
          iconSize: [isSelected ? 18 : 13, isSelected ? 18 : 13],
          iconAnchor: [isSelected ? 9 : 6, isSelected ? 9 : 6],
        }),
      });
      marker.bindTooltip(`${road.road_name} (${road.distance_from_user_m} m)`, { direction: 'top' });
      marker.on('click', () => onSelectRoad?.(road));
      marker.addTo(layerGroup);
    });

    const coordKey = `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
    if (!hasAutoCenteredRef.current || lastCenteredKeyRef.current !== coordKey) {
      map.setView(center, 16, { animate: true });
      hasAutoCenteredRef.current = true;
      lastCenteredKeyRef.current = coordKey;
    }
  }, [coords, accuracy, locationName, nearbyRoads, selectedRoad, activeTraffic, onSelectRoad]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  if (!coords) {
    return (
      <div className="h-[460px] rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-2">
        <MapPin className="w-10 h-10 text-slate-400" />
        <p className="text-sm font-bold text-slate-700">Waiting for GPS Coordinates</p>
        <p className="text-xs text-slate-500 max-w-md">
          Grant browser location permission or select a manual location to center the OpenStreetMap view.
        </p>
      </div>
    );
  }

  const osmUrl = `https://www.openstreetmap.org/?mlat=${coords.lat}&mlon=${coords.lng}#map=16/${coords.lat}/${coords.lng}`;

  return (
    <div className="relative w-full h-[460px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
      <div ref={leafletDivRef} className="w-full h-full z-0" />

      {/* Top-Left Map Engine Pill */}
      <div className="absolute top-3 left-3 z-[500] flex flex-wrap items-center gap-2 pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-1.5 shadow-md text-xs font-bold text-slate-800 flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>OpenStreetMap Live</span>
        </div>

        <a
          href={osmUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-1.5 shadow-md text-xs font-bold text-brand-700 hover:bg-white flex items-center space-x-1 transition"
        >
          <span>OpenStreetMap</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Bottom-Left Theme Toggle */}
      <div className="absolute bottom-4 left-3 z-[500] pointer-events-auto">
        <button
          type="button"
          onClick={() => setMapTheme((prev) => (prev === 'ROADMAP' ? 'SATELLITE' : 'ROADMAP'))}
          className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-2 shadow-lg text-xs font-bold text-slate-800 hover:bg-white flex items-center space-x-2 transition"
        >
          <Layers className="w-4 h-4 text-brand-600" />
          <span>{mapTheme === 'SATELLITE' ? 'Roadmap' : 'Satellite'}</span>
        </button>
      </div>

      {/* Bottom-Right Recenter + Zoom Controls */}
      <div className="absolute bottom-4 right-3 z-[500] flex flex-col items-center space-y-2 pointer-events-auto">
        <button
          type="button"
          onClick={handleRecenter}
          className="w-10 h-10 rounded-full bg-white text-brand-600 hover:bg-brand-50 border border-slate-200 shadow-lg flex items-center justify-center transition"
          title="Recenter on my current location"
        >
          <Crosshair className="w-5 h-5" />
        </button>

        <div className="flex flex-col bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden divide-y divide-slate-100">
          <button
            type="button"
            onClick={handleZoomIn}
            className="w-10 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 transition"
            title="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="w-10 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 transition"
            title="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
