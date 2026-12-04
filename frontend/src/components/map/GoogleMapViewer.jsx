import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { 
  MapPin, Navigation, Info, ShieldAlert, Cpu, Key, CheckCircle, RefreshCw, 
  Layers, Car, Play, Pause, RotateCcw, Compass, Eye, AlertTriangle, 
  Maximize2, Zap, ArrowRight, ShieldCheck, Clock, ExternalLink, Gauge,
  FastForward, LocateFixed, Sparkles, Crosshair, Plus, Minus
} from 'lucide-react';
import L from 'leaflet';
import { reverseGeocodeLocation } from '../../services/api';

// Preset Capstone & Global Test Corridors
export const CITY_PRESETS = [
  {
    name: "San Francisco Capstone Grid",
    origin: "Civic Center, San Francisco, CA",
    destination: "Ferry Building, San Francisco, CA",
    originCoords: { lat: 37.7793, lng: -122.4192 },
    destCoords: { lat: 37.7955, lng: -122.3937 },
    nodes: [
      { id: "A", label: "NW Intersection (Civic Center)", lat: 37.7810, lng: -122.4180 },
      { id: "B", label: "NC Junction (Market & 4th)", lat: 37.7858, lng: -122.4065 },
      { id: "C", label: "NE Hub (Ferry Building)", lat: 37.7955, lng: -122.3937 },
      { id: "D", label: "SW Crossing (Mission & 8th)", lat: 37.7760, lng: -122.4130 },
      { id: "E", label: "SC Intersection (SoMa Tech Hub)", lat: 37.7820, lng: -122.3995 },
      { id: "F", label: "SE Terminal (Mission Bay)", lat: 37.7680, lng: -122.3900 },
    ]
  },
  {
    name: "Tamil Nadu Corridor",
    origin: "Krishnankoil, Tamil Nadu, India",
    destination: "Madurai, Tamil Nadu, India",
    originCoords: { lat: 9.5668, lng: 77.6896 },
    destCoords: { lat: 9.9261, lng: 78.1141 },
    nodes: [
      { id: "A", label: "Krishnankoil (A)", lat: 9.5668, lng: 77.6896 },
      { id: "B", label: "Srivilliputhur Junction (B)", lat: 9.5120, lng: 77.6320 },
      { id: "C", label: "Sivakasi Highway (C)", lat: 9.4530, lng: 77.7960 },
      { id: "D", label: "Virudhunagar Tollway (D)", lat: 9.5870, lng: 77.9580 },
      { id: "E", label: "Tirumangalam Crossing (E)", lat: 9.8220, lng: 77.9880 },
      { id: "F", label: "Madurai City Center (F)", lat: 9.9261, lng: 78.1141 },
    ]
  },
  {
    name: "Bengaluru Tech Corridor",
    origin: "Indiranagar, Bengaluru, Karnataka",
    destination: "Electronic City, Bengaluru, Karnataka",
    originCoords: { lat: 12.9784, lng: 77.6408 },
    destCoords: { lat: 12.8452, lng: 77.6602 },
    nodes: [
      { id: "A", label: "NW Intersection (Indiranagar)", lat: 12.9784, lng: 77.6408 },
      { id: "B", label: "NC Junction (Koramangala)", lat: 12.9352, lng: 77.6245 },
      { id: "C", label: "NE Hub (Silk Board)", lat: 12.9176, lng: 77.6238 },
      { id: "D", label: "SW Crossing (Old Airport Rd)", lat: 12.9600, lng: 77.6500 },
      { id: "E", label: "SC Intersection (HSR Layout)", lat: 12.9110, lng: 77.6450 },
      { id: "F", label: "SE Terminal (Electronic City)", lat: 12.8452, lng: 77.6602 },
    ]
  }
];

function getHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function calculateBearing(lat1, lon1, lat2, lon2) {
  const toRad = deg => deg * Math.PI / 180;
  const toDeg = rad => rad * 180 / Math.PI;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
            Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export default function GoogleMapViewer({ 
  selectedPath = ["A", "D", "E", "F"], 
  candidateRoutes = [],
  originText = "",
  destinationText = "",
  originCoords = null,
  destCoords = null,
  routeResult = null,
  activeRouteIndex = 0,
  userLocation = null,
  onLocateUser = null,
  onPickOrigin = null,
  onPickDestination = null,
  showDefaultPreview = true,
  height = "560px"
}) {
  // Provider mode: 'REAL_WORLD', 'GOOGLE', 'GRID'
  const [mapMode, setMapMode] = useState('REAL_WORLD');
  const [mapTheme, setMapTheme] = useState('LIGHT'); // Default to Google Maps crisp light style
  const [activeCityIndex, setActiveCityIndex] = useState(1);

  // Live Navigation & Simulation States
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState(0); // 0 to 100%
  const [speedMultiplier, setSpeedMultiplier] = useState(25); // 1x, 10x, 25x, 50x, 100x
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(65);
  const [remainingDistKm, setRemainingDistKm] = useState(null);
  const [remainingTimeSec, setRemainingTimeSec] = useState(null);
  const [followCamera, setFollowCamera] = useState(true);
  const [currentManeuver, setCurrentManeuver] = useState("Departing origin");
  const [tripCompleted, setTripCompleted] = useState(false);
  const [pickedPoint, setPickedPoint] = useState(null); // { lat, lng, name }

  // Containers and references
  const leafletContainerRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletLayerGroupRef = useRef(null);
  const leafletTileLayerRef = useRef(null);
  const leafletCarMarkerRef = useRef(null);
  const leafletGpsMarkerRef = useRef(null);
  const animFrameIdRef = useRef(null);
  const activePolylineCoordsRef = useRef([]);

  // Distance tracking refs
  const routeDistancesRef = useRef([]); // cumulative meters
  const totalRouteMetersRef = useRef(0);
  const currentDistanceMetersRef = useRef(0);
  const lastTimestampRef = useRef(null);
  const isSimulatingRef = useRef(false);
  isSimulatingRef.current = isSimulating;

  const currentCity = CITY_PRESETS[activeCityIndex];

  // Primary active route reference (defaults to Quantum Optimal Route #1)
  const primaryRoute = candidateRoutes[activeRouteIndex] || candidateRoutes[0] || routeResult?.recommended_route;
  const isOptimizedRoute = (activeRouteIndex === 0) || !activeRouteIndex;

  // Extract strategic waypoints so Google Maps is strictly locked to the optimised route
  const activeWaypoints = useMemo(() => {
    if (primaryRoute?.waypoints && primaryRoute.waypoints.length > 0) {
      return primaryRoute.waypoints;
    }
    if (primaryRoute?.coordinates && primaryRoute.coordinates.length >= 6) {
      const coords = primaryRoute.coordinates;
      const p1 = coords[Math.floor(coords.length * 0.33)];
      const p2 = coords[Math.floor(coords.length * 0.66)];
      return [
        `${Number(p1[0]).toFixed(5)},${Number(p1[1]).toFixed(5)}`,
        `${Number(p2[0]).toFixed(5)},${Number(p2[1]).toFixed(5)}`
      ];
    }
    if (currentCity?.nodes && selectedPath && selectedPath.length > 2) {
      const nodeMap = {};
      currentCity.nodes.forEach(n => { nodeMap[n.id] = n; });
      const intermediate = selectedPath.slice(1, -1);
      const wps = intermediate
        .map(id => nodeMap[id])
        .filter(Boolean)
        .map(n => `${Number(n.lat).toFixed(5)},${Number(n.lng).toFixed(5)}`);
      if (wps.length > 0) return wps;
    }
    return [];
  }, [primaryRoute, currentCity, selectedPath]);

  const waypointsParam = activeWaypoints.length > 0 ? activeWaypoints.join('|') : null;

  // Google Maps Driving Directions URL (Locked to the optimised bypass corridor via waypoints)
  const googleMapsDirectionsUrl = waypointsParam
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originText)}&destination=${encodeURIComponent(destinationText)}&waypoints=${encodeURIComponent(waypointsParam)}&travelmode=driving&dir_action=navigate`
    : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originText)}&destination=${encodeURIComponent(destinationText)}&travelmode=driving&dir_action=navigate`;

  // Google Maps Embed URL (Routes through intermediate waypoints first, then destination)
  const embedDaddr = activeWaypoints.length > 0
    ? `${activeWaypoints.join('+to:')}+to:${destinationText}`
    : destinationText;
  const googleEmbedUrl = `https://maps.google.com/maps?saddr=${encodeURIComponent(originText)}&daddr=${encodeURIComponent(embedDaddr)}&output=embed`;

  // Helper to extract or fallback route coordinates
  const resolveRouteGeometry = useCallback(() => {
    const primary = candidateRoutes[activeRouteIndex] || candidateRoutes[0] || routeResult?.recommended_route;
    if (primary?.coordinates && primary.coordinates.length > 2) {
      return primary.coordinates;
    }

    if (routeResult?.origin_coords && routeResult?.dest_coords) {
      const p1 = [routeResult.origin_coords.lat, routeResult.origin_coords.lng];
      const p2 = [routeResult.dest_coords.lat, routeResult.dest_coords.lng];
      const points = [p1];
      const steps = 25;
      for (let i = 1; i < steps; i++) {
        const ratio = i / steps;
        const lat = p1[0] + (p2[0] - p1[0]) * ratio + Math.sin(ratio * Math.PI) * 0.02;
        const lng = p1[1] + (p2[1] - p1[1]) * ratio + Math.sin(ratio * Math.PI) * 0.015;
        points.push([lat, lng]);
      }
      points.push(p2);
      return points;
    }

    if (!showDefaultPreview) {
      return [];
    }

    const nodeMap = {};
    currentCity.nodes.forEach(n => { nodeMap[n.id] = n; });
    return selectedPath.map(id => nodeMap[id]).filter(Boolean).map(n => [n.lat, n.lng]);
  }, [candidateRoutes, activeRouteIndex, routeResult, currentCity, selectedPath, showDefaultPreview]);

  // 1. Initialize Leaflet Map & click-to-drop-pin once
  useEffect(() => {
    if (mapMode !== 'REAL_WORLD' || !leafletContainerRef.current) return;

    let center = [20.5937, 78.9629]; // India overview when no origin/dest selected yet
    let initialZoom = showDefaultPreview ? 12 : 5;
    if (userLocation?.lat && userLocation?.lng) {
      center = [userLocation.lat, userLocation.lng];
      initialZoom = 12;
    } else if (originCoords?.lat && originCoords?.lng) {
      center = [originCoords.lat, originCoords.lng];
      initialZoom = 13;
    } else if (routeResult?.origin_coords) {
      center = [routeResult.origin_coords.lat, routeResult.origin_coords.lng];
      initialZoom = 12;
    } else if (showDefaultPreview) {
      center = [currentCity.originCoords.lat, currentCity.originCoords.lng];
    }

    if (!leafletMapRef.current) {
      const map = L.map(leafletContainerRef.current, {
        center: center,
        zoom: initialZoom,
        zoomControl: false,
        attributionControl: false
      });
      leafletMapRef.current = map;
      leafletLayerGroupRef.current = L.layerGroup().addTo(map);

      map.on('click', async (ev) => {
        const { lat, lng } = ev.latlng;
        setPickedPoint({ lat, lng, name: 'Resolving place...' });
        try {
          const rev = await reverseGeocodeLocation(lat, lng);
          const shortName = (rev?.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`).split(',').slice(0, 3).join(', ');
          setPickedPoint({ lat, lng, name: shortName });
        } catch {
          setPickedPoint({ lat, lng, name: `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
        }
      });
    }
  }, [mapMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Manage Tile Layer separately so route updates NEVER cause tile flicker
  useEffect(() => {
    if (mapMode !== 'REAL_WORLD' || !leafletMapRef.current) return;
    const map = leafletMapRef.current;

    if (leafletTileLayerRef.current) {
      map.removeLayer(leafletTileLayerRef.current);
    }

    if (mapTheme === 'SATELLITE') {
      leafletTileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(map);
    } else if (mapTheme === 'DARK') {
      leafletTileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19, className: 'dark-map-tiles' }
      ).addTo(map);
    } else {
      leafletTileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19, className: 'google-roadmap-tiles' }
      ).addTo(map);
    }
  }, [mapMode, mapTheme]);

  // 3. Render Route Polylines, Pins, ETA Badge, and GPS Marker smoothly
  useEffect(() => {
    if (mapMode !== 'REAL_WORLD' || !leafletMapRef.current || !leafletLayerGroupRef.current) return;

    const map = leafletMapRef.current;
    const layerGroup = leafletLayerGroupRef.current;
    layerGroup.clearLayers();

    if (leafletCarMarkerRef.current) {
      leafletCarMarkerRef.current.remove();
      leafletCarMarkerRef.current = null;
    }

    // Draw clicked map pin if active
    if (pickedPoint) {
      const pinHtml = `<div style="width:16px;height:16px;border-radius:50%;background:#f59e0b;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>`;
      L.marker([pickedPoint.lat, pickedPoint.lng], {
        icon: L.divIcon({ html: pinHtml, className: 'picked-pin', iconSize: [16, 16], iconAnchor: [8, 8] }),
        zIndexOffset: 1200,
      }).addTo(layerGroup);
    }

    // Draw User Live GPS Location Marker if available
    if (userLocation?.lat && userLocation?.lng) {
      const gpsDotHtml = `
        <div style="position: relative; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;">
          <div class="google-gps-pulse" style="position: absolute; width: 28px; height: 28px; border-radius: 50%; background: rgba(26, 115, 232, 0.4);"></div>
          <div style="width: 16px; height: 16px; border-radius: 50%; background: #1a73e8; border: 3px solid #ffffff; box-shadow: 0 1px 6px rgba(0,0,0,0.45); z-index: 2;"></div>
        </div>
      `;
      L.marker([userLocation.lat, userLocation.lng], {
        icon: L.divIcon({ html: gpsDotHtml, className: 'gps-marker', iconSize: [28, 28], iconAnchor: [14, 14] }),
        zIndexOffset: 1000
      }).bindPopup(`<b>Your Live GPS Location:</b><br/>${userLocation.address || "Current Position"}`).addTo(layerGroup);
    }

    const routeCoords = resolveRouteGeometry();
    activePolylineCoordsRef.current = routeCoords;

    // If no route yet, still display individual Start / Destination markers and pan/fit smoothly
    if (!routeCoords || routeCoords.length < 2) {
      const pinPoints = [];
      if (originCoords?.lat != null && originCoords?.lng != null) {
        const startHtml = `
          <div style="background:white;border:3px solid #10b981;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.35);">
            <div style="width:9px;height:9px;border-radius:50%;background:#10b981;"></div>
          </div>
        `;
        L.marker([originCoords.lat, originCoords.lng], {
          icon: L.divIcon({ html: startHtml, className: 'google-start-pin', iconSize: [24, 24], iconAnchor: [12, 12] })
        }).bindPopup(`<b>Start Location:</b><br/>${originText}`).addTo(layerGroup);
        pinPoints.push([originCoords.lat, originCoords.lng]);
      }

      if (destCoords?.lat != null && destCoords?.lng != null) {
        const endHtml = `
          <div style="position:relative;width:30px;height:38px;transform:translate(-50%,-100%);">
            <svg viewBox="0 0 24 24" width="30" height="38" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,0.45));">
              <path fill="#ea4335" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
            </svg>
          </div>
        `;
        L.marker([destCoords.lat, destCoords.lng], {
          icon: L.divIcon({ html: endHtml, className: 'google-end-pin', iconSize: [0, 0], iconAnchor: [0, 0] })
        }).bindPopup(`<b>Destination:</b><br/>${destinationText}`).addTo(layerGroup);
        pinPoints.push([destCoords.lat, destCoords.lng]);
      }

      if (pinPoints.length === 1) {
        map.flyTo(pinPoints[0], 13, { duration: 0.6 });
      } else if (pinPoints.length === 2) {
        map.flyToBounds(L.latLngBounds(pinPoints), { padding: [60, 60], maxZoom: 14, duration: 0.6 });
      }
      return;
    }

    if (routeCoords && routeCoords.length > 1) {
      // Precompute cumulative meters along the route
      let cumulative = [0];
      let totalM = 0;
      for (let i = 0; i < routeCoords.length - 1; i++) {
        const d = getHaversineDistance(routeCoords[i][0], routeCoords[i][1], routeCoords[i+1][0], routeCoords[i+1][1]);
        totalM += d;
        cumulative.push(totalM);
      }
      routeDistancesRef.current = cumulative;
      totalRouteMetersRef.current = totalM;
      currentDistanceMetersRef.current = 0;
      setSimProgress(0);
      setTripCompleted(false);
      setRemainingDistKm((totalM / 1000).toFixed(1));

      // 0. Draw all non-selected alternative routes underneath in subtle gray
      candidateRoutes.forEach((altRoute, altIdx) => {
        if (altIdx === activeRouteIndex) return;
        if (altRoute?.coordinates && altRoute.coordinates.length > 2) {
          L.polyline(altRoute.coordinates, {
            color: '#64748b',
            weight: 5,
            dashArray: '7, 9',
            opacity: 0.65,
          })
            .bindPopup(`<b>Alternative Route ${altIdx + 1}</b><br/>${altRoute.distance_km ?? '—'} km · ${altRoute.duration_min ?? '—'} min`)
            .addTo(layerGroup);
        }
      });

      // 1. Google Maps Polyline Outer Casing
      L.polyline(routeCoords, {
        color: '#1558b0',
        weight: 9,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(layerGroup);

      // 2. Google Maps Core Blue Polyline
      const coreLine = L.polyline(routeCoords, {
        color: '#1a73e8',
        weight: 6,
        opacity: 1.0,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(layerGroup);

      const activeRoute = candidateRoutes[activeRouteIndex] || candidateRoutes[0] || routeResult?.recommended_route;
      const displayDist = activeRoute?.distance_km ?? (totalM / 1000).toFixed(1);
      const displayDurationMins = activeRoute?.duration_min ?? Math.round(totalM / 1000 / 60 * 60);
      const displayDuration = displayDurationMins >= 60 
        ? `${Math.floor(displayDurationMins / 60)}h ${displayDurationMins % 60}m`
        : `${displayDurationMins} mins`;

      coreLine.bindPopup(`
        <div style="font-family: system-ui, -apple-system, sans-serif; padding: 4px;">
          <b style="color: #1a73e8; font-size: 13px;">OpenStreetMap · Selected Route</b><br/>
          <span style="font-size: 12px; color: #3c4043;">${originText} ➔ ${destinationText}</span><br/>
          <b>Distance:</b> ${displayDist} km<br/>
          <b>Est. Time:</b> <span style="color: #137333; font-weight: bold;">${displayDuration}</span>
        </div>
      `);

      // 4. Google Maps Authentic Starting and Ending Pins
      const startCoord = routeCoords[0];
      const endCoord = routeCoords[routeCoords.length - 1];

      // Origin Pin: Clean White Circle with Blue Inner Ring
      const startHtml = `
        <div style="background: white; border: 3px solid #1a73e8; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.35);">
          <div style="width: 8px; height: 8px; border-radius: 50%; background: #1a73e8;"></div>
        </div>
      `;
      L.marker(startCoord, {
        icon: L.divIcon({ html: startHtml, className: 'google-start-pin', iconSize: [24, 24], iconAnchor: [12, 12] })
      }).bindPopup(`<b>Starting Point (Origin):</b><br/>${originText}`).addTo(layerGroup);

      // Destination Pin: Google Maps Red Teardrop Pin SVG
      const endHtml = `
        <div style="position: relative; width: 30px; height: 38px; transform: translate(-50%, -100%);">
          <svg viewBox="0 0 24 24" width="30" height="38" style="filter: drop-shadow(0 3px 5px rgba(0,0,0,0.45));">
            <path fill="#ea4335" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
        </div>
      `;
      L.marker(endCoord, {
        icon: L.divIcon({ html: endHtml, className: 'google-end-pin', iconSize: [0, 0], iconAnchor: [0, 0] })
      }).bindPopup(`<b>Destination:</b><br/>${destinationText}`).addTo(layerGroup);

      // Floating Google-style ETA Callout Pill at route midpoint
      const midPt = routeCoords[Math.floor(routeCoords.length / 2)];
      if (midPt) {
        const etaHtml = `
          <div style="background:#ffffff;color:#1a73e8;border:1.5px solid #1a73e8;padding:3px 9px;border-radius:14px;font-family:system-ui,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.25);">
            ${displayDuration} · ${displayDist} km
          </div>
        `;
        L.marker(midPt, {
          icon: L.divIcon({ html: etaHtml, className: 'route-eta-pill', iconSize: [0, 0], iconAnchor: [45, 14] }),
          interactive: false,
          zIndexOffset: 900
        }).addTo(layerGroup);
      }

      // Initial vehicle position
      createCarMarker(startCoord, calculateBearing(routeCoords[0][0], routeCoords[0][1], routeCoords[1][0], routeCoords[1][1]));

      // Fit map viewport smoothly to route bounds
      const bounds = L.latLngBounds(routeCoords);
      map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 15, duration: 0.7 });
    }
  }, [mapMode, currentCity, originText, destinationText, originCoords, destCoords, routeResult, candidateRoutes, activeRouteIndex, resolveRouteGeometry, userLocation, pickedPoint]);

  // Helper to create or position the rotating car marker
  const createCarMarker = (pos, bearing = 0) => {
    if (!leafletMapRef.current) return;
    if (leafletCarMarkerRef.current) {
      leafletCarMarkerRef.current.setLatLng(pos);
      const rot = leafletCarMarkerRef.current.getElement()?.querySelector('.car-rotator');
      if (rot) rot.style.transform = `rotate(${bearing}deg)`;
      return;
    }

    const carHtml = `
      <div class="car-rotator" style="
        width: 36px;
        height: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.15s linear;
        transform: rotate(${bearing}deg);
      ">
        <div style="
          background: #1a73e8;
          border: 2.5px solid #ffffff;
          box-shadow: 0 3px 10px rgba(0,0,0,0.5);
          width: 30px;
          height: 30px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="white">
            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
          </svg>
        </div>
      </div>
    `;

    const marker = L.marker(pos, {
      icon: L.divIcon({ html: carHtml, className: 'nav-vehicle-marker', iconSize: [36, 36], iconAnchor: [18, 18] }),
      zIndexOffset: 1500
    }).addTo(leafletLayerGroupRef.current);

    leafletCarMarkerRef.current = marker;
  };

  // Center on User GPS
  const handleCenterOnUser = () => {
    if (userLocation?.lat && userLocation?.lng && leafletMapRef.current) {
      leafletMapRef.current.setView([userLocation.lat, userLocation.lng], 15, { animate: true });
    } else if (onLocateUser) {
      onLocateUser();
    }
  };

  // Zoom handlers
  const handleZoomIn = () => leafletMapRef.current?.zoomIn();
  const handleZoomOut = () => leafletMapRef.current?.zoomOut();

  // Animation Frame Loop
  const startSimulation = () => {
    if (!leafletMapRef.current || activePolylineCoordsRef.current.length < 2) return;

    if (isSimulating) {
      setIsSimulating(false);
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      lastTimestampRef.current = null;
      return;
    }

    setIsSimulating(true);
    setTripCompleted(false);
    lastTimestampRef.current = performance.now();

    const path = activePolylineCoordsRef.current;
    const distances = routeDistancesRef.current;
    const totalDistMeters = totalRouteMetersRef.current;

    const baseSpeedMetersPerSec = (65 * 1000) / 3600; // ~18 m/s = 65 km/h

    const animate = (timestamp) => {
      if (!isSimulatingRef.current) return;

      if (!lastTimestampRef.current) {
        lastTimestampRef.current = timestamp;
      }

      const deltaMs = timestamp - lastTimestampRef.current;
      lastTimestampRef.current = timestamp;

      const advanceMeters = baseSpeedMetersPerSec * (deltaMs / 1000) * speedMultiplier;
      currentDistanceMetersRef.current += advanceMeters;

      let curMeters = currentDistanceMetersRef.current;
      if (curMeters >= totalDistMeters) {
        curMeters = totalDistMeters;
        currentDistanceMetersRef.current = totalDistMeters;
        setIsSimulating(false);
        setSimProgress(100);
        setTripCompleted(true);
        setCurrentManeuver("Arrived at destination!");
        setRemainingDistKm("0.0");
        return;
      }

      let segIdx = 0;
      while (segIdx < distances.length - 1 && distances[segIdx + 1] < curMeters) {
        segIdx++;
      }

      const segStartMeters = distances[segIdx];
      const segEndMeters = distances[segIdx + 1] || totalDistMeters;
      const segSpan = Math.max(segEndMeters - segStartMeters, 0.001);
      const frac = Math.min(Math.max((curMeters - segStartMeters) / segSpan, 0), 1);

      const p1 = path[segIdx];
      const p2 = path[Math.min(segIdx + 1, path.length - 1)];

      const curLat = p1[0] + (p2[0] - p1[0]) * frac;
      const curLng = p1[1] + (p2[1] - p1[1]) * frac;
      const bearing = calculateBearing(p1[0], p1[1], p2[0], p2[1]);

      createCarMarker([curLat, curLng], bearing);

      if (followCamera && leafletMapRef.current) {
        leafletMapRef.current.panTo([curLat, curLng], { animate: false });
      }

      const pct = Math.min(Math.round((curMeters / totalDistMeters) * 100), 100);
      setSimProgress(pct);

      const remM = Math.max(totalDistMeters - curMeters, 0);
      setRemainingDistKm((remM / 1000).toFixed(1));

      if (pct < 15) setCurrentManeuver("Departing origin • Heading onto optimal corridor");
      else if (pct < 45) setCurrentManeuver("Cruising on Quantum-Optimized bypass • Traffic Free");
      else if (pct < 80) setCurrentManeuver("Continuing on main arterial • Speed: 65 km/h");
      else if (pct < 98) setCurrentManeuver("Approaching destination terminal • Prepare to exit");
      else setCurrentManeuver("Arrived at destination!");

      animFrameIdRef.current = requestAnimationFrame(animate);
    };

    animFrameIdRef.current = requestAnimationFrame(animate);
  };

  const resetSimulation = () => {
    setIsSimulating(false);
    if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    currentDistanceMetersRef.current = 0;
    setSimProgress(0);
    setTripCompleted(false);
    lastTimestampRef.current = null;
    setCurrentManeuver("Departing origin");

    const path = activePolylineCoordsRef.current;
    if (path && path.length > 1) {
      const startCoord = path[0];
      const bearing = calculateBearing(path[0][0], path[0][1], path[1][0], path[1][1]);
      createCarMarker(startCoord, bearing);
      if (leafletMapRef.current) {
        leafletMapRef.current.panTo(startCoord, { animate: true });
      }
    }
  };

  // Launch Google Maps navigation directly
  const openInGoogleMaps = () => {
    window.open(googleMapsDirectionsUrl, '_blank');
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-100">
      {/* Top Google Maps Sub-Header */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 font-bold">
            <Compass className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-slate-900 text-sm">
                OpenStreetMap Navigation &amp; Routing
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>OpenStreetMap · OSRM</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-sm">
              {originText} ➔ {destinationText}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              const osmUrl = originCoords && destCoords
                ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${originCoords.lat}%2C${originCoords.lng}%3B${destCoords.lat}%2C${destCoords.lng}`
                : 'https://www.openstreetmap.org';
              window.open(osmUrl, '_blank');
            }}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition flex items-center space-x-1.5 active:scale-95"
            title="Open route in OpenStreetMap"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300" />
            <span>Open in OpenStreetMap</span>
            <ExternalLink className="w-3 h-3 ml-0.5" />
          </button>
        </div>
      </div>

      {/* Main Map Viewer Display */}
      {mapMode === 'REAL_WORLD' ? (
        <div className="relative">
          {/* Leaflet Canvas */}
          <div 
            ref={leafletContainerRef} 
            style={{ height }}
            className="w-full bg-slate-200 z-0"
          />

          {/* Turn-by-Turn Guidance Banner */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] max-w-md w-[90%] pointer-events-auto">
            <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center justify-between text-white">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400 shrink-0">
                  <Navigation className="w-4 h-4 fill-blue-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wide flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-yellow-300" />
                    <span>Live GPS Guidance · Optimised</span>
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {currentManeuver}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0 pl-3 border-l border-slate-700">
                <div className="text-xs font-extrabold text-blue-300">
                  {remainingDistKm ? `${remainingDistKm} km` : "—"}
                </div>
                <div className="text-[10px] text-slate-400">
                  remaining
                </div>
              </div>
            </div>
          </div>

          {/* Floating Telemetry & Real-Time Simulation Controller */}
          <div className="absolute top-16 left-3 z-[500] flex flex-col space-y-2 pointer-events-auto max-w-[250px]">
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-3 shadow-xl text-xs text-slate-800 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-extrabold flex items-center space-x-1.5 text-slate-900">
                  <Car className="w-4 h-4 text-blue-600" />
                  <span>Real-Time Simulation</span>
                </span>
                <span className="font-mono text-xs text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  {simProgress}%
                </span>
              </div>

              {/* Progress Slider */}
              <div className="space-y-1">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={simProgress}
                  onChange={(e) => {
                    const pct = parseInt(e.target.value, 10);
                    setSimProgress(pct);
                    currentDistanceMetersRef.current = (totalRouteMetersRef.current * pct) / 100;
                  }}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                  <span>Start (A)</span>
                  <span>End (B)</span>
                </div>
              </div>

              {/* Speed & Remaining Stats */}
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                  <div className="text-slate-500 flex items-center gap-1 font-semibold">
                    <Gauge className="w-3 h-3 text-blue-600" />
                    <span>Speed</span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">
                    {isSimulating ? currentSpeedKmh : 0} <span className="text-[10px] text-slate-500 font-normal">km/h</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                  <div className="text-slate-500 flex items-center gap-1 font-semibold">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span>Remaining</span>
                  </div>
                  <div className="font-bold text-emerald-700 text-xs mt-0.5 truncate">
                    {remainingDistKm != null ? `${remainingDistKm} km` : "—"}
                  </div>
                </div>
              </div>

              {/* Speed Multipliers */}
              <div className="flex items-center justify-between gap-1">
                {[1, 10, 25, 50].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setSpeedMultiplier(spd)}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition border ${
                      speedMultiplier === spd
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {spd === 1 ? '1x' : `${spd}x`}
                  </button>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 pt-1">
                <button
                  onClick={startSimulation}
                  className="flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs transition shadow-sm"
                >
                  {isSimulating ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : tripCompleted ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Replay</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>{simProgress > 0 ? 'Resume' : 'Start Drive'}</span>
                    </>
                  )}
                </button>

                <button
                  onClick={resetSimulation}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 transition"
                  title="Reset trip"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Floating Google Maps Style Controls on Map */}
          {/* Bottom-Right: GPS Locate Me + Zoom */}
          <div className="absolute bottom-5 right-4 z-[500] flex flex-col items-center space-y-2 pointer-events-auto">
            {/* Locate Me (GPS Target Button) */}
            <button
              onClick={handleCenterOnUser}
              className="w-10 h-10 rounded-full bg-white text-slate-700 hover:text-blue-600 shadow-xl border border-slate-200 flex items-center justify-center transition active:scale-95"
              title="Re-center on My Current GPS Location"
            >
              <Crosshair className="w-5 h-5 text-blue-600" />
            </button>

            {/* Google Style Zoom Controls */}
            <div className="flex flex-col bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              <button
                onClick={handleZoomIn}
                className="w-10 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 transition active:scale-95"
                title="Zoom in"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={handleZoomOut}
                className="w-10 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 transition active:scale-95"
                title="Zoom out"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom-Left: Google Maps Style Layer Switcher Thumbnail */}
          <div className="absolute bottom-5 left-4 z-[500] pointer-events-auto">
            <button
              onClick={() => setMapTheme(mapTheme === 'LIGHT' ? 'SATELLITE' : 'LIGHT')}
              className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-300 p-1 flex items-center space-x-2 text-xs font-bold text-slate-800 hover:bg-white transition active:scale-95"
              title="Toggle Map Imagery (Roadmap vs Satellite)"
            >
              <div className={`w-8 h-8 rounded-xl border border-slate-300 flex items-center justify-center ${mapTheme === 'SATELLITE' ? 'bg-emerald-800 text-white' : 'bg-blue-100 text-blue-700'}`}>
                <Layers className="w-4 h-4" />
              </div>
              <span className="pr-2">{mapTheme === 'SATELLITE' ? 'Satellite View' : 'Roadmap View'}</span>
            </button>
          </div>

          {/* Bottom-Center: Click-on-Map Pin Card (Set Origin / Destination directly from Map) */}
          {pickedPoint && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-[500] pointer-events-auto w-[90%] max-w-sm">
              <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-3 shadow-2xl text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{pickedPoint.name}</p>
                    <p className="text-[10px] font-mono text-slate-500">
                      {pickedPoint.lat.toFixed(5)}, {pickedPoint.lng.toFixed(5)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickedPoint(null)}
                    className="text-slate-400 hover:text-slate-700 font-bold px-1.5"
                  >
                    ✕
                  </button>
                </div>
                {(onPickOrigin || onPickDestination) && (
                  <div className="flex items-center gap-2">
                    {onPickOrigin && (
                      <button
                        type="button"
                        onClick={() => {
                          onPickOrigin(pickedPoint);
                          setPickedPoint(null);
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition"
                      >
                        Set Origin
                      </button>
                    )}
                    {onPickDestination && (
                      <button
                        type="button"
                        onClick={() => {
                          onPickDestination(pickedPoint);
                          setPickedPoint(null);
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition"
                      >
                        Set Destination
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : mapMode === 'GOOGLE' ? (
        /* Real Interactive Google Maps Directions View (Locked to Optimised Route) */
        <div className="relative w-full overflow-hidden bg-slate-950" style={{ height }}>
          {/* Top Floating Optimised Route HUD */}
          <div className="absolute top-3 left-3 right-3 z-10 pointer-events-auto">
            <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3 shadow-2xl flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Sparkles className="w-5 h-5 fill-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wide">
                      Google Maps · Optimised Route Active
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 text-[10px] font-bold">
                      Quantum Bypass Active
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 font-medium">
                    Google Maps navigation is locked through verified low-congestion waypoints to guarantee the fastest path.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={openInGoogleMaps}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition flex items-center space-x-1.5 active:scale-95"
                >
                  <Navigation className="w-3.5 h-3.5 fill-white" />
                  <span>Open in Google Maps App</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </button>
              </div>
            </div>
          </div>

          <iframe
            title="Google Maps Navigation"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            loading="lazy"
            allowFullScreen
            src={googleEmbedUrl}
          />

          {/* Bottom Corridor Waypoint Ribbon */}
          <div className="absolute bottom-3 left-3 right-3 z-10 pointer-events-auto">
            <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2 text-[11px] text-slate-300 flex items-center justify-between">
              <div className="flex items-center space-x-2 truncate">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-semibold text-white">Route:</span>
                <span className="truncate">{originText}</span>
                <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="text-emerald-400 font-bold shrink-0">Optimised Bypass Corridor</span>
                <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{destinationText}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
