import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  Network, Server, Activity, Video, AlertTriangle, CheckCircle2, 
  Layers, Sliders, RefreshCw, MapPin, Eye, Zap, ShieldCheck, 
  Building2, Info, Compass
} from 'lucide-react';
import L from 'leaflet';
import { getDefaultNetwork, updateTrafficEdge } from '../services/api';
import { CITY_PRESETS } from '../components/map/GoogleMapViewer';

export default function TrafficNetworkPage() {
  const [network, setNetwork] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [activeTab, setActiveTab] = useState('MAP'); // 'MAP' or 'TOPOLOGY'
  const [mapTheme, setMapTheme] = useState('DARK'); // 'DARK', 'LIGHT', 'SATELLITE'
  const [activeCityIndex, setActiveCityIndex] = useState(0); // default to San Francisco
  const [isUpdating, setIsUpdating] = useState(false);

  // Leaflet refs
  const mapContainerRef = useRef(null);
  const leafletMapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const tileLayerRef = useRef(null);

  // Load default network topology from backend
  const loadNetwork = useCallback(() => {
    getDefaultNetwork()
      .then(data => {
        setNetwork(data);
        if (data.edges && data.edges.length > 0 && !selectedEdge) {
          setSelectedEdge(data.edges[1]); // default to bottleneck BC
        }
      })
      .catch(err => console.error("Error loading default network:", err));
  }, [selectedEdge]);

  useEffect(() => {
    loadNetwork();
  }, [loadNetwork]);

  // Current corridor preset nodes
  const currentCity = CITY_PRESETS[activeCityIndex] || CITY_PRESETS[0];
  const nodeCoords = {};
  currentCity.nodes.forEach(n => {
    nodeCoords[n.id] = { lat: n.lat, lng: n.lng, label: n.label };
  });

  // Initialize and update Leaflet Map
  useEffect(() => {
    if (activeTab !== 'MAP' || !mapContainerRef.current) return;

    // Initialize map instance if not created
    if (!leafletMapRef.current) {
      const initialCenter = [currentCity.originCoords.lat, currentCity.originCoords.lng];
      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: 13,
        zoomControl: true,
        attributionControl: false
      });

      leafletMapRef.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);
    }

    const map = leafletMapRef.current;

    // Update tile layer based on mapTheme
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    if (mapTheme === 'SATELLITE') {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(map);
    } else if (mapTheme === 'LIGHT') {
      tileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19 }
      ).addTo(map);
    } else {
      // Dark High-Contrast tiles (clean, no watermarks)
      tileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: 19, className: 'dark-map-tiles' }
      ).addTo(map);
    }

    // Clear previous vector layers
    const layerGroup = layerGroupRef.current;
    layerGroup.clearLayers();

    const allPoints = [];

    // Render Edges first (so markers stay on top)
    const edgesToRender = network?.edges || [
      { id: "e_AB", source: "A", target: "B", congestion_level: "LOW", current_vehicle_count: 12, estimated_delay_sec: 15, distance_km: 1.2 },
      { id: "e_BC", source: "B", target: "C", congestion_level: "HIGH", current_vehicle_count: 52, estimated_delay_sec: 95, distance_km: 1.5 },
      { id: "e_AD", source: "A", target: "D", congestion_level: "LOW", current_vehicle_count: 14, estimated_delay_sec: 18, distance_km: 1.1 },
      { id: "e_BE", source: "B", target: "E", congestion_level: "MEDIUM", current_vehicle_count: 32, estimated_delay_sec: 42, distance_km: 1.4 },
      { id: "e_CF", source: "C", target: "F", congestion_level: "HIGH", current_vehicle_count: 48, estimated_delay_sec: 80, distance_km: 1.8 },
      { id: "e_DE", source: "D", target: "E", congestion_level: "LOW", current_vehicle_count: 11, estimated_delay_sec: 16, distance_km: 1.3 },
      { id: "e_EF", source: "E", target: "F", congestion_level: "LOW", current_vehicle_count: 15, estimated_delay_sec: 20, distance_km: 1.6 },
    ];

    edgesToRender.forEach(edge => {
      const p1 = nodeCoords[edge.source];
      const p2 = nodeCoords[edge.target];
      if (!p1 || !p2) return;

      const isSelected = selectedEdge?.id === edge.id;
      let strokeColor = "#10b981"; // Low: Green
      if (edge.congestion_level === "MEDIUM") strokeColor = "#f59e0b"; // Medium: Amber
      if (edge.congestion_level === "HIGH") strokeColor = "#ef4444"; // High: Red

      // Draw background glow if selected
      if (isSelected) {
        L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], {
          color: strokeColor,
          weight: 12,
          opacity: 0.4,
          lineCap: 'round'
        }).addTo(layerGroup);
      }

      // Main edge polyline
      const line = L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], {
        color: strokeColor,
        weight: isSelected ? 6 : 4,
        opacity: 0.95,
        lineCap: 'round',
        dashArray: edge.congestion_level === 'HIGH' ? '6, 8' : undefined
      }).addTo(layerGroup);

      line.bindPopup(`
        <div style="font-family: system-ui; padding: 4px; min-width: 170px;">
          <div style="font-weight: bold; font-size: 13px; color: ${strokeColor};">
            Link ${edge.source} → ${edge.target} (${edge.id})
          </div>
          <div style="margin-top: 4px; font-size: 11px; color: #334155; line-height: 1.5;">
            Congestion: <b>${edge.congestion_level}</b><br/>
            Vehicles: <b>${edge.current_vehicle_count || 20} veh</b><br/>
            Queue Delay: <b>${edge.estimated_delay_sec || 25}s</b><br/>
            Length: <b>${edge.distance_km || 1.4} km</b>
          </div>
        </div>
      `);

      line.on('click', () => {
        setSelectedEdge(edge);
      });
    });

    // Render Nodes (A through F)
    const nodesToRender = network?.nodes || currentCity.nodes;
    nodesToRender.forEach(node => {
      const coord = nodeCoords[node.id];
      if (!coord) return;

      allPoints.push([coord.lat, coord.lng]);

      const isConnectedToSelected = selectedEdge && (selectedEdge.source === node.id || selectedEdge.target === node.id);

      const markerHtml = `
        <div style="
          background: ${isConnectedToSelected ? '#0284c7' : '#0f172a'};
          color: white;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 2.5px solid ${isConnectedToSelected ? '#38bdf8' : '#94a3b8'};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: bold;
          box-shadow: 0 0 ${isConnectedToSelected ? '14px #38bdf8' : '6px rgba(0,0,0,0.5)'};
          cursor: pointer;
          transition: transform 0.2s;
        ">
          ${node.id}
        </div>
      `;

      const marker = L.marker([coord.lat, coord.lng], {
        icon: L.divIcon({ html: markerHtml, className: 'custom-node-icon', iconSize: [30, 30], iconAnchor: [15, 15] }),
        zIndexOffset: isConnectedToSelected ? 500 : 100
      }).addTo(layerGroup);

      marker.bindPopup(`
        <div style="font-family: system-ui; padding: 4px; min-width: 160px;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="background: #0284c7; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold; font-size: 11px;">
              Node ${node.id}
            </span>
            <strong style="font-size: 12px; color: #0f172a;">${coord.label || `Intersection ${node.id}`}</strong>
          </div>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #64748b;">
            Sensor status: <b>Active</b><br/>
            Camera feed: <b>Live (YOLOv8)</b>
          </p>
        </div>
      `);
    });

    // Auto-fit bounds if we have nodes
    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }

  }, [activeTab, network, mapTheme, activeCityIndex, selectedEdge, currentCity]);

  // Handle Congestion Level Override
  const handleCongestionChange = async (newLevel) => {
    if (!selectedEdge) return;
    setIsUpdating(true);
    try {
      let vCount = 10;
      let delay = 15.0;
      let density = 0.25;

      if (newLevel === "MEDIUM") {
        vCount = 28;
        delay = 45.0;
        density = 0.65;
      } else if (newLevel === "HIGH") {
        vCount = 55;
        delay = 120.0;
        density = 0.95;
      }

      await updateTrafficEdge({
        edge_id: selectedEdge.id,
        congestion_level: newLevel,
        vehicle_count: vCount,
        density: density,
        queue_meters: vCount * 2.5
      });

      // Update local state
      setNetwork(prev => {
        if (!prev) return prev;
        const updatedEdges = prev.edges.map(e => {
          if (e.id === selectedEdge.id) {
            return {
              ...e,
              congestion_level: newLevel,
              current_vehicle_count: vCount,
              density: density,
              estimated_delay_sec: delay
            };
          }
          return e;
        });
        return { ...prev, edges: updatedEdges };
      });

      setSelectedEdge(prev => ({
        ...prev,
        congestion_level: newLevel,
        current_vehicle_count: vCount,
        density: density,
        estimated_delay_sec: delay
      }));
    } catch (err) {
      console.error("Failed to update edge:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Corridor Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Traffic Network &amp; Sensor Topology
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
              Live Sensor Active
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Real-time urban intersection nodes, road link capacities, and computer vision camera feeds.
          </p>
        </div>

        {/* View Switcher & Corridor Presets */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Corridor Presets */}
          <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
            {CITY_PRESETS.map((city, idx) => (
              <button
                key={idx}
                onClick={() => setActiveCityIndex(idx)}
                className={`px-2.5 py-1 rounded-lg transition flex items-center space-x-1 ${
                  activeCityIndex === idx
                    ? 'bg-white text-brand-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{city.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          {/* Map vs Graph Tab */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('MAP')}
              className={`px-3 py-1 rounded-lg transition flex items-center space-x-1.5 ${
                activeTab === 'MAP'
                  ? 'bg-white text-brand-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Map View</span>
            </button>
            <button
              onClick={() => setActiveTab('TOPOLOGY')}
              className={`px-3 py-1 rounded-lg transition flex items-center space-x-1.5 ${
                activeTab === 'TOPOLOGY'
                  ? 'bg-white text-brand-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Abstract Graph</span>
            </button>
          </div>
        </div>
      </div>

      {/* Network Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="app-card p-4 space-y-1">
          <span className="text-xs font-medium text-slate-500 uppercase">Monitored Intersections</span>
          <div className="text-2xl font-extrabold text-slate-900">{network?.nodes?.length || 6} Nodes</div>
          <span className="text-[11px] text-emerald-600 font-semibold">100% Operational</span>
        </div>
        <div className="app-card p-4 space-y-1">
          <span className="text-xs font-medium text-slate-500 uppercase">Road Link Segments</span>
          <div className="text-2xl font-extrabold text-slate-900">{network?.edges?.length || 7} Links</div>
          <span className="text-[11px] text-slate-500">Dynamic travel times</span>
        </div>
        <div className="app-card p-4 space-y-1">
          <span className="text-xs font-medium text-slate-500 uppercase">YOLO CCTV Cameras</span>
          <div className="text-2xl font-extrabold text-brand-600">3 Feeds</div>
          <span className="text-[11px] text-brand-700">Nodes B, D &amp; E active</span>
        </div>
        <div className="app-card p-4 space-y-1">
          <span className="text-xs font-medium text-slate-500 uppercase">Active Bottleneck</span>
          <div className="text-2xl font-extrabold text-rose-600">Link BC</div>
          <span className="text-[11px] text-rose-600 font-semibold">Heavy Queue Delay</span>
        </div>
      </div>

      {/* Main Map / Topology Grid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Cols: Interactive Map or Abstract Topology */}
        <div className="lg:col-span-2 app-card overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-base font-bold text-slate-900">
                {currentCity.name} · Urban Sensor Grid
              </h3>
            </div>

            {activeTab === 'MAP' && (
              <div className="flex items-center space-x-2">
                {/* Congestion Legend */}
                <div className="hidden sm:flex items-center space-x-3 text-[11px] font-semibold text-slate-600 mr-2">
                  <span className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Low</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Med</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>High</span>
                  </span>
                </div>

                <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                  <button
                    onClick={() => setMapTheme('DARK')}
                    className={`px-2 py-0.5 rounded transition ${mapTheme === 'DARK' ? 'bg-slate-900 text-white font-semibold' : 'text-slate-600'}`}
                  >
                    Dark
                  </button>
                  <button
                    onClick={() => setMapTheme('LIGHT')}
                    className={`px-2 py-0.5 rounded transition ${mapTheme === 'LIGHT' ? 'bg-slate-200 text-slate-900 font-semibold' : 'text-slate-600'}`}
                  >
                    Light
                  </button>
                  <button
                    onClick={() => setMapTheme('SATELLITE')}
                    className={`px-2 py-0.5 rounded transition ${mapTheme === 'SATELLITE' ? 'bg-slate-900 text-white font-semibold' : 'text-slate-600'}`}
                  >
                    Satellite
                  </button>
                </div>
              </div>
            )}
          </div>

          {activeTab === 'MAP' ? (
            <div className="relative">
              <div 
                ref={mapContainerRef} 
                className="w-full h-[500px] bg-slate-950 z-0"
              />

              {/* Floating Helper Tip */}
              <div className="absolute bottom-3 left-3 z-[400] bg-slate-900/85 backdrop-blur-sm border border-slate-700/80 rounded-lg px-2.5 py-1 text-[11px] text-slate-300 flex items-center space-x-1.5 pointer-events-none">
                <Info className="w-3.5 h-3.5 text-cyan-400" />
                <span>Click any node or road link to inspect and modify congestion</span>
              </div>
            </div>
          ) : (
            <div className="h-[500px] bg-slate-950 p-6 flex items-center justify-center">
              <div className="text-center space-y-4 max-w-md">
                <Server className="w-14 h-14 text-cyan-400 mx-auto" />
                <h4 className="text-base font-bold text-white font-sans">
                  Mathematical Representation: G = (V, E)
                </h4>
                <p className="text-xs font-mono text-slate-300">
                  |V| = 6 Urban Intersections, |E| = 7 Bidirectional Road Links
                </p>
                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs font-mono text-cyan-300 space-y-1 text-left">
                  <p className="font-bold text-white mb-1">Graph Adjacency Matrix:</p>
                  <p>A ➔ B (1.2 km, Low) | A ➔ D (1.1 km, Low)</p>
                  <p>B ➔ C (1.5 km, HIGH) | B ➔ E (1.4 km, Med)</p>
                  <p>C ➔ F (1.8 km, HIGH) | D ➔ E (1.3 km, Low)</p>
                  <p>E ➔ F (1.6 km, Low)</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Selected Link Live Inspector & Congestion Simulator */}
        <div className="space-y-4">
          <div className="app-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-brand-600" />
                <span>Link Inspector</span>
              </h4>
              <span className="text-xs font-mono font-bold text-slate-500">
                {selectedEdge ? selectedEdge.id : "Select Link"}
              </span>
            </div>

            {selectedEdge ? (
              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-slate-500 uppercase font-semibold">Connection:</span>
                  <div className="text-base font-bold text-slate-900 mt-0.5">
                    Intersection {selectedEdge.source} ➔ Intersection {selectedEdge.target}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">Congestion Level</span>
                    <div className={`font-bold mt-1 text-sm ${
                      selectedEdge.congestion_level === 'HIGH' ? 'text-rose-600' :
                      selectedEdge.congestion_level === 'MEDIUM' ? 'text-amber-600' : 'text-emerald-600'
                    }`}>
                      {selectedEdge.congestion_level}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">Vehicle Count</span>
                    <div className="font-bold text-slate-900 mt-1 text-sm">
                      {selectedEdge.current_vehicle_count} veh
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">Queue Delay</span>
                    <div className="font-bold text-slate-900 mt-1 text-sm">
                      {selectedEdge.estimated_delay_sec} sec
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">Segment Distance</span>
                    <div className="font-bold text-slate-900 mt-1 text-sm">
                      {selectedEdge.distance_km} km
                    </div>
                  </div>
                </div>

                {/* Real-time Congestion Modifier */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <span className="font-bold text-slate-700 block">
                    Simulate Live Congestion Shift:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleCongestionChange('LOW')}
                      disabled={isUpdating}
                      className={`py-2 rounded-lg font-bold text-xs transition border ${
                        selectedEdge.congestion_level === 'LOW'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      Low
                    </button>
                    <button
                      onClick={() => handleCongestionChange('MEDIUM')}
                      disabled={isUpdating}
                      className={`py-2 rounded-lg font-bold text-xs transition border ${
                        selectedEdge.congestion_level === 'MEDIUM'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      Medium
                    </button>
                    <button
                      onClick={() => handleCongestionChange('HIGH')}
                      disabled={isUpdating}
                      className={`py-2 rounded-lg font-bold text-xs transition border ${
                        selectedEdge.congestion_level === 'HIGH'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      High
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Updates QUBO edge penalty weights dynamically across the network.
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Click on any road link on the map to inspect telemetry.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
