import asyncio
import math
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import settings
from app.services.maps_service import GoogleMapsService, calculate_haversine


TRAFFIC_THRESHOLDS = {
    "LOW": {
        "rule": "delay_ratio <= 0.10 and delay_sec <= 60",
        "description": "Road traffic is moving with relatively little delay."
    },
    "MODERATE": {
        "rule": "delay_ratio <= 0.30 and delay_sec <= 180",
        "description": "Some traffic is present, with a noticeable increase in travel time."
    },
    "HIGH": {
        "rule": "delay_ratio <= 0.60 and delay_sec <= 420",
        "description": "Heavy traffic is causing significant delays."
    },
    "SEVERE": {
        "rule": "delay_ratio > 0.60 or delay_sec > 420",
        "description": "Very heavy congestion is causing substantial delays."
    },
}


def classify_traffic_delay(normal_sec: Optional[float], traffic_sec: Optional[float]) -> Dict[str, Any]:
    """
    Classifies live traffic condition transparently from normal vs traffic-aware travel times.
    Returns UNAVAILABLE when either duration is missing or non-positive.
    """
    if normal_sec is None or traffic_sec is None or normal_sec <= 0 or traffic_sec <= 0:
        return {
            "condition": "UNAVAILABLE",
            "label": "UNAVAILABLE",
            "delay_sec": None,
            "delay_ratio": None,
            "interpretation": "Live numerical traffic-aware travel time is unavailable from the configured routing APIs."
        }

    delay_sec = max(0.0, round(traffic_sec - normal_sec, 1))
    delay_ratio = round(delay_sec / normal_sec, 4)

    if delay_ratio <= 0.10 and delay_sec <= 60:
        level = "LOW"
    elif delay_ratio <= 0.30 and delay_sec <= 180:
        level = "MODERATE"
    elif delay_ratio <= 0.60 and delay_sec <= 420:
        level = "HIGH"
    else:
        level = "SEVERE"

    return {
        "condition": level,
        "label": f"{level} TRAFFIC",
        "delay_sec": int(round(delay_sec)),
        "delay_ratio": delay_ratio,
        "interpretation": TRAFFIC_THRESHOLDS[level]["description"]
    }


def classify_speed_congestion(free_flow_kmh: Optional[float], current_kmh: Optional[float]) -> Dict[str, Any]:
    """
    Computes Congestion Percentage = ((Free Flow Speed - Current Speed) / Free Flow Speed) * 100
    and classifies traffic into LOW, MODERATE, HIGH, or SEVERE when valid speeds are provided.
    """
    if (
        free_flow_kmh is None
        or current_kmh is None
        or free_flow_kmh <= 0
        or current_kmh < 0
    ):
        return {
            "condition": "UNAVAILABLE",
            "label": "UNAVAILABLE",
            "congestion_percentage": None,
            "interpretation": "Valid free-flow and current speeds are unavailable.",
        }

    pct = round(max(0.0, min(100.0, ((free_flow_kmh - current_kmh) / free_flow_kmh) * 100.0)), 1)
    if pct <= 15.0:
        level = "LOW"
    elif pct <= 35.0:
        level = "MODERATE"
    elif pct <= 60.0:
        level = "HIGH"
    else:
        level = "SEVERE"

    return {
        "condition": level,
        "label": f"{level} TRAFFIC",
        "congestion_percentage": pct,
        "interpretation": TRAFFIC_THRESHOLDS[level]["description"],
    }


def _parse_google_duration_seconds(duration_str: Optional[str]) -> Optional[int]:
    """Parses Routes API v2 duration strings such as '142s' into integer seconds."""
    if not duration_str or not isinstance(duration_str, str):
        return None
    cleaned = duration_str.strip()
    if cleaned.endswith("s"):
        try:
            return int(round(float(cleaned[:-1])))
        except ValueError:
            return None
    return None


def _extend_probe_target(lat1: float, lng1: float, lat2: float, lng2: float, min_dist_m: float = 800.0) -> Tuple[float, float]:
    """
    Extends a very short vector (e.g., 20m to nearest road snap) along the same bearing
    to ~800m so route APIs can evaluate actual corridor traversal time.
    """
    dist_m = calculate_haversine(lat1, lng1, lat2, lng2) * 1000.0
    if dist_m >= min_dist_m:
        return lat2, lng2
    if dist_m < 5.0:
        # Default ~800m north-east probe if point coincides with origin
        return lat1 + 0.0055, lng1 + 0.0055

    scale = min_dist_m / dist_m
    probe_lat = lat1 + (lat2 - lat1) * scale
    probe_lng = lng1 + (lng2 - lng1) * scale
    return round(probe_lat, 6), round(probe_lng, 6)


def _format_road_type(osm_value: Optional[str]) -> str:
    if not osm_value:
        return "Road"
    mapping = {
        "motorway": "Highway / Expressway",
        "trunk": "Trunk Road",
        "primary": "Primary Arterial",
        "secondary": "Secondary Road",
        "tertiary": "Tertiary Road",
        "residential": "Residential Street",
        "living_street": "Local Street",
        "unclassified": "Local Road",
        "service": "Service Road",
    }
    return mapping.get(osm_value.lower(), osm_value.replace("_", " ").title())


class GpsTrafficService:
    """
    Provides privacy-preserving, dynamic GPS location reverse-geocoding, real nearby
    road discovery, and Google Maps Platform traffic-aware delay analysis.
    Never fabricates vehicle counts, congestion levels, or road names.
    """

    def __init__(self):
        self.user_agent = "Q-DRIVE-GPS-Traffic/1.0"
        self.maps_service = GoogleMapsService()
        self._overview_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
        self._cache_ttl_sec: float = 30.0
        self._google_denied_until: float = 0.0

    @property
    def api_key(self) -> str:
        return settings.GOOGLE_MAPS_API_KEY or ""

    @property
    def tomtom_key(self) -> str:
        return getattr(settings, "TOMTOM_API_KEY", "") or ""

    async def reverse_geocode_location(self, lat: float, lng: float, client: httpx.AsyncClient) -> Dict[str, Any]:
        """Resolves GPS coordinates to a real human-readable location using OpenStreetMap (Photon / Nominatim)."""
        address = await self.maps_service.reverse_geocode(lat, lng, client)
        return {
            "address": address,
            "provider": "OpenStreetMap (Photon / Nominatim)",
        }

    async def _probe_google_routes_v2(
        self,
        client: httpx.AsyncClient,
        orig_lat: float,
        orig_lng: float,
        dest_lat: float,
        dest_lng: float,
    ) -> Dict[str, Any]:
        """Queries Google Routes API v2 with TRAFFIC_AWARE_OPTIMAL for live vs static durations."""
        if not self.api_key:
            return {
                "ok": False,
                "status": "NO_API_KEY",
                "message": "GOOGLE_MAPS_API_KEY is not configured in backend environment variables.",
            }

        url = "https://routes.googleapis.com/directions/v2:computeRoutes"
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": "routes.duration,routes.staticDuration,routes.distanceMeters,routes.description",
        }
        payload = {
            "origin": {"location": {"latLng": {"latitude": orig_lat, "longitude": orig_lng}}},
            "destination": {"location": {"latLng": {"latitude": dest_lat, "longitude": dest_lng}}},
            "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_AWARE_OPTIMAL",
        }

        try:
            resp = await client.post(url, json=payload, headers=headers, timeout=6.0)
            data = resp.json()
            if resp.status_code == 200 and data.get("routes"):
                route = data["routes"][0]
                traffic_sec = _parse_google_duration_seconds(route.get("duration"))
                static_sec = _parse_google_duration_seconds(route.get("staticDuration"))
                return {
                    "ok": True,
                    "provider": "Google Routes API (TRAFFIC_AWARE_OPTIMAL)",
                    "normal_duration_sec": static_sec,
                    "traffic_duration_sec": traffic_sec,
                    "distance_m": route.get("distanceMeters"),
                    "summary": route.get("description") or None,
                }

            err = data.get("error", {})
            err_status = err.get("status") or f"HTTP_{resp.status_code}"
            raw_msg = err.get("message") or "Google Routes API request did not return route traffic data."
            if err_status == "PERMISSION_DENIED" or resp.status_code == 403:
                friendly_msg = (
                    f"Google Routes API (routes.googleapis.com) returned 403 PERMISSION_DENIED: {raw_msg} "
                    "To resolve: in Google Cloud Console, enable Billing on your project, enable 'Routes API', "
                    "and ensure your GOOGLE_MAPS_API_KEY in backend/.env allows Routes API (without HTTP-referrer-only blocks)."
                )
            else:
                friendly_msg = raw_msg
            return {
                "ok": False,
                "status": err_status,
                "message": friendly_msg,
            }
        except Exception as exc:
            return {
                "ok": False,
                "status": "NETWORK_ERROR",
                "message": f"Failed to reach Google Routes API: {exc}",
            }

    async def _probe_google_directions_legacy(
        self,
        client: httpx.AsyncClient,
        orig_lat: float,
        orig_lng: float,
        dest_lat: float,
        dest_lng: float,
    ) -> Dict[str, Any]:
        """Fallback query to Google Directions API with departure_time=now."""
        if not self.api_key:
            return {
                "ok": False,
                "status": "NO_API_KEY",
                "message": "GOOGLE_MAPS_API_KEY is not configured.",
            }

        url = "https://maps.googleapis.com/maps/api/directions/json"
        params = {
            "origin": f"{orig_lat},{orig_lng}",
            "destination": f"{dest_lat},{dest_lng}",
            "mode": "driving",
            "departure_time": "now",
            "traffic_model": "best_guess",
            "key": self.api_key,
        }
        try:
            resp = await client.get(url, params=params, timeout=6.0)
            data = resp.json()
            status = data.get("status", "UNKNOWN")
            if status == "OK" and data.get("routes"):
                leg = data["routes"][0]["legs"][0]
                normal_sec = leg.get("duration", {}).get("value")
                traffic_sec = leg.get("duration_in_traffic", {}).get("value")
                return {
                    "ok": traffic_sec is not None,
                    "provider": "Google Directions API (Live Traffic)",
                    "normal_duration_sec": normal_sec,
                    "traffic_duration_sec": traffic_sec,
                    "distance_m": leg.get("distance", {}).get("value"),
                    "summary": data["routes"][0].get("summary") or None,
                    "status": "OK" if traffic_sec is not None else "NO_TRAFFIC_FIELD",
                    "message": None if traffic_sec is not None else "Google Directions returned base duration without duration_in_traffic.",
                }
            return {
                "ok": False,
                "status": status,
                "message": data.get("error_message") or f"Google Directions API status: {status}",
            }
        except Exception as exc:
            return {
                "ok": False,
                "status": "NETWORK_ERROR",
                "message": f"Failed to reach Google Directions API: {exc}",
            }

    async def _probe_osrm_baseline(
        self,
        client: httpx.AsyncClient,
        orig_lat: float,
        orig_lng: float,
        dest_lat: float,
        dest_lng: float,
    ) -> Optional[Dict[str, Any]]:
        """Retrieves non-traffic free-flow baseline duration, distance, speed & geometry from OSRM."""
        try:
            url = (
                f"https://router.project-osrm.org/route/v1/driving/"
                f"{orig_lng},{orig_lat};{dest_lng},{dest_lat}?overview=full&geometries=geojson"
            )
            resp = await client.get(url, timeout=5.0)
            if resp.status_code == 200:
                data = resp.json()
                if data.get("code") == "Ok" and data.get("routes"):
                    r = data["routes"][0]
                    dist_m = round(r.get("distance", 0))
                    dur_s = round(r.get("duration", 0))
                    speed_kmh = round((dist_m / 1000.0) / (dur_s / 3600.0), 1) if dur_s > 0 and dist_m > 0 else None
                    coords = r.get("geometry", {}).get("coordinates") or []
                    latlng_geom = [[round(pt[1], 6), round(pt[0], 6)] for pt in coords if len(pt) >= 2]
                    return {
                        "distance_m": dist_m,
                        "free_flow_duration_sec": dur_s,
                        "baseline_speed_kmh": speed_kmh,
                        "geometry": latlng_geom,
                    }
        except Exception:
            pass
        return None

    async def _probe_tomtom_flow(
        self,
        client: httpx.AsyncClient,
        lat: float,
        lng: float,
    ) -> Dict[str, Any]:
        """Queries TomTom Traffic Flow Segment Data API (relative0/10/json) when TOMTOM_API_KEY is configured."""
        if not self.tomtom_key:
            return {"ok": False, "status": "NO_API_KEY", "message": "TOMTOM_API_KEY is not configured."}

        url = "https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json"
        params = {
            "point": f"{lat},{lng}",
            "unit": "KMPH",
            "key": self.tomtom_key,
        }
        try:
            resp = await client.get(url, params=params, timeout=6.0)
            if resp.status_code == 403 or resp.status_code == 401:
                return {"ok": False, "status": "PERMISSION_DENIED", "message": "TomTom API key rejected or unauthorized."}
            if resp.status_code == 429:
                return {"ok": False, "status": "RATE_LIMITED", "message": "TomTom API rate limit reached."}
            if resp.status_code != 200:
                return {"ok": False, "status": f"HTTP_{resp.status_code}", "message": f"TomTom API returned HTTP {resp.status_code}."}

            flow = resp.json().get("flowSegmentData", {})
            curr_speed = flow.get("currentSpeed")
            free_speed = flow.get("freeFlowSpeed")
            curr_tt = flow.get("currentTravelTime")
            free_tt = flow.get("freeFlowTravelTime")
            confidence = flow.get("confidence")
            road_closure = flow.get("roadClosure")
            pts = flow.get("coordinates", {}).get("coordinate", []) or []
            geom = [[round(float(p["latitude"]), 6), round(float(p["longitude"]), 6)] for p in pts if "latitude" in p and "longitude" in p]
            return {
                "ok": curr_speed is not None and free_speed is not None,
                "status": "OK",
                "provider": "TomTom Traffic Flow API",
                "current_speed_kmh": round(float(curr_speed), 1) if curr_speed is not None else None,
                "free_flow_speed_kmh": round(float(free_speed), 1) if free_speed is not None else None,
                "current_travel_time_sec": int(round(curr_tt)) if curr_tt is not None else None,
                "free_flow_travel_time_sec": int(round(free_tt)) if free_tt is not None else None,
                "confidence": round(float(confidence), 3) if confidence is not None else None,
                "road_closure": bool(road_closure) if road_closure is not None else None,
                "geometry": geom,
            }
        except Exception as exc:
            return {"ok": False, "status": "NETWORK_ERROR", "message": f"Failed to reach TomTom Traffic API: {exc}"}

    async def _fetch_google_traffic_for_segment(
        self,
        client: httpx.AsyncClient,
        orig_lat: float,
        orig_lng: float,
        dest_lat: float,
        dest_lng: float,
    ) -> Dict[str, Any]:
        """Attempts Routes API v2 first, then Directions API, reporting exact status without fake data."""
        v2 = await self._probe_google_routes_v2(client, orig_lat, orig_lng, dest_lat, dest_lng)
        if v2.get("ok"):
            return v2

        legacy = await self._probe_google_directions_legacy(client, orig_lat, orig_lng, dest_lat, dest_lng)
        if legacy.get("ok"):
            return legacy

        # Prefer the v2 diagnostic message unless v2 wasn't tried
        return {
            "ok": False,
            "status": v2.get("status") or legacy.get("status") or "UNAVAILABLE",
            "message": v2.get("message") or legacy.get("message") or "Google live traffic-aware routing is unavailable.",
        }

    async def _discover_nearby_roads(self, client: httpx.AsyncClient, lat: float, lng: float) -> List[Dict[str, Any]]:
        """
        Discovers real named roads around (lat, lng) using OSRM Nearest + Photon reverse lookups.
        Never invents synthetic road names.
        """
        roads_by_name: Dict[str, Dict[str, Any]] = {}

        def _add_candidate(
            name: Optional[str],
            r_lat: float,
            r_lng: float,
            road_type: str,
            source: str,
            geometry: Optional[List[List[float]]] = None,
        ):
            if not name or not isinstance(name, str):
                return
            clean = name.strip()
            if len(clean) < 2 or clean.lower() in {"unnamed", "unnamed road", "towards platform"}:
                return
            dist_m = int(round(calculate_haversine(lat, lng, r_lat, r_lng) * 1000.0))
            key = clean.lower()
            existing = roads_by_name.get(key)
            if existing is None or dist_m < existing["distance_from_user_m"]:
                roads_by_name[key] = {
                    "road_name": clean,
                    "road_type": road_type,
                    "distance_from_user_m": dist_m,
                    "lat": round(r_lat, 6),
                    "lng": round(r_lng, 6),
                    "discovery_source": source,
                    "geometry": geometry or (existing.get("geometry") if existing else None),
                }
            elif geometry and not existing.get("geometry"):
                existing["geometry"] = geometry

        # Concurrent lookups: OSRM nearest + OSRM 2km directional step probes + Overpass + center Photon
        osrm_nearest_task = client.get(
            f"https://router.project-osrm.org/nearest/v1/driving/{lng},{lat}?number=15",
            timeout=5.0,
        )
        corridor_probes = [
            (0.02, 0.02),
            (-0.02, -0.02),
            (0.02, -0.02),
        ]
        osrm_step_tasks = [
            client.get(
                f"https://router.project-osrm.org/route/v1/driving/{lng},{lat};{lng + dlng},{lat + dlat}?steps=true&overview=false",
                timeout=5.0,
            )
            for dlat, dlng in corridor_probes
        ]
        overpass_query = f'[out:json][timeout:5];way(around:2000,{lat},{lng})["highway"]["name"];out center geom 15;'
        overpass_task = client.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": overpass_query},
            timeout=5.0,
        )
        photon_task = client.get(
            f"https://photon.komoot.io/reverse?lat={lat}&lon={lng}&limit=5",
            timeout=4.0,
        )

        results = await asyncio.gather(
            osrm_nearest_task,
            *osrm_step_tasks,
            overpass_task,
            photon_task,
            return_exceptions=True,
        )

        # Parse OSRM nearest response
        osrm_res = results[0]
        if isinstance(osrm_res, httpx.Response) and osrm_res.status_code == 200:
            try:
                data = osrm_res.json()
                for wp in data.get("waypoints", []):
                    loc = wp.get("location")
                    if loc and len(loc) == 2:
                        _add_candidate(
                            wp.get("name"),
                            float(loc[1]),
                            float(loc[0]),
                            "Drivable Road",
                            "OSRM Road Network",
                        )
            except Exception:
                pass

        # Parse OSRM directional corridor step probes (captures real named roads & highways nearby)
        for step_res in results[1:4]:
            if isinstance(step_res, httpx.Response) and step_res.status_code == 200:
                try:
                    data = step_res.json()
                    steps = data.get("routes", [{}])[0].get("legs", [{}])[0].get("steps", [])
                    for st in steps:
                        name = st.get("name") or ""
                        ref = st.get("ref") or ""
                        display_road = f"{name} ({ref})" if name and ref else (name or ref)
                        loc = st.get("maneuver", {}).get("location")
                        if display_road and loc and len(loc) == 2:
                            _add_candidate(
                                display_road,
                                float(loc[1]),
                                float(loc[0]),
                                "Highway / Arterial Road" if ref else "Drivable Road",
                                "OSRM Road Network",
                            )
                except Exception:
                    pass

        # Parse Overpass named highways response (including real way geometry)
        overpass_res = results[4]
        if isinstance(overpass_res, httpx.Response) and overpass_res.status_code == 200:
            try:
                data = overpass_res.json()
                for el in data.get("elements", []):
                    tags = el.get("tags", {})
                    center_pt = el.get("center")
                    if not center_pt:
                        continue
                    raw_geom = el.get("geometry") or []
                    way_geom = [
                        [round(float(pt["lat"]), 6), round(float(pt["lon"]), 6)]
                        for pt in raw_geom
                        if "lat" in pt and "lon" in pt
                    ]
                    _add_candidate(
                        tags.get("name"),
                        float(center_pt["lat"]),
                        float(center_pt["lon"]),
                        _format_road_type(tags.get("highway")),
                        "OpenStreetMap Overpass",
                        geometry=way_geom if len(way_geom) >= 2 else None,
                    )
            except Exception:
                pass

        # Parse Photon reverse response
        p_res = results[5]
        if isinstance(p_res, httpx.Response) and p_res.status_code == 200:
            try:
                data = p_res.json()
                for feat in data.get("features", []):
                    props = feat.get("properties", {})
                    coords = feat.get("geometry", {}).get("coordinates")
                    if not coords or len(coords) != 2:
                        continue
                    r_lng, r_lat = float(coords[0]), float(coords[1])
                    osm_key = props.get("osm_key", "")
                    osm_val = props.get("osm_value", "")
                    if osm_key == "highway":
                        _add_candidate(
                            props.get("name"),
                            r_lat,
                            r_lng,
                            _format_road_type(osm_val),
                            "OpenStreetMap / Photon",
                        )
                    elif props.get("street"):
                        _add_candidate(
                            props.get("street"),
                            r_lat,
                            r_lng,
                            "Street",
                            "OpenStreetMap / Photon",
                        )
            except Exception:
                pass

        sorted_roads = sorted(roads_by_name.values(), key=lambda r: r["distance_from_user_m"])
        for idx, road in enumerate(sorted_roads[:8]):
            road["road_id"] = f"road_{idx + 1}"
        return sorted_roads[:8]

    async def analyze_road_traffic(
        self,
        lat: float,
        lng: float,
        road_lat: float,
        road_lng: float,
        road_name: str,
        client: Optional[httpx.AsyncClient] = None,
        road_geometry: Optional[List[List[float]]] = None,
    ) -> Dict[str, Any]:
        """
        Evaluates real road distance, baseline OSRM speed/time, and live traffic conditions
        from TomTom Traffic Flow API or Google Routes API when configured & authorized.
        Never fabricates live traffic speeds, delays, or vehicle counts.
        """
        own_client = client is None
        if own_client:
            client = httpx.AsyncClient(headers={"User-Agent": self.user_agent}, timeout=8.0)

        try:
            probe_lat, probe_lng = _extend_probe_target(lat, lng, road_lat, road_lng, min_dist_m=900.0)
            osrm_res = await self._probe_osrm_baseline(client, lat, lng, probe_lat, probe_lng)

            distance_from_user_m = int(round(calculate_haversine(lat, lng, road_lat, road_lng) * 1000.0))
            free_flow_sec = osrm_res.get("free_flow_duration_sec") if osrm_res else None
            probe_dist_m = osrm_res.get("distance_m") if osrm_res else None
            baseline_speed_kmh = osrm_res.get("baseline_speed_kmh") if osrm_res else None
            geometry = road_geometry if (road_geometry and len(road_geometry) >= 2) else (osrm_res.get("geometry") if osrm_res else None)

            # 1. Try TomTom Traffic Flow API if configured
            if self.tomtom_key:
                tt = await self._probe_tomtom_flow(client, road_lat, road_lng)
                if tt.get("ok"):
                    curr_spd = tt["current_speed_kmh"]
                    free_spd = tt["free_flow_speed_kmh"]
                    speed_cls = classify_speed_congestion(free_spd, curr_spd)
                    curr_tt = tt.get("current_travel_time_sec")
                    free_tt = tt.get("free_flow_travel_time_sec")
                    delay_sec = max(0, curr_tt - free_tt) if (curr_tt is not None and free_tt is not None) else None
                    tt_geom = tt.get("geometry") or geometry
                    return {
                        "road_name": road_name,
                        "distance_from_user_m": distance_from_user_m,
                        "probe_distance_m": probe_dist_m,
                        "traffic_data_available": True,
                        "provider": "TomTom Traffic Flow API",
                        "current_speed_kmh": curr_spd,
                        "free_flow_speed_kmh": free_spd,
                        "congestion_percentage": speed_cls["congestion_percentage"],
                        "normal_travel_time_sec": free_tt or free_flow_sec,
                        "traffic_aware_travel_time_sec": curr_tt,
                        "estimated_traffic_delay_sec": delay_sec,
                        "confidence": tt.get("confidence"),
                        "road_closure": tt.get("road_closure"),
                        "traffic_condition": speed_cls["condition"],
                        "traffic_condition_label": speed_cls["label"],
                        "interpretation": speed_cls["interpretation"],
                        "is_traffic_aware": True,
                        "q_drive_weight_factor": round(max(1.0, (free_spd / max(curr_spd, 1.0))), 3) if free_spd and curr_spd else None,
                        "geometry": tt_geom,
                        "status_message": "Live traffic speed and congestion retrieved from TomTom Traffic Flow API.",
                        "evaluated_at": datetime.now(timezone.utc).isoformat(),
                    }

            # 2. Try Google Routes / Directions if configured and not recently denied
            google_status = None
            google_msg = None
            if self.api_key and time.time() >= self._google_denied_until:
                g_res = await self._fetch_google_traffic_for_segment(client, lat, lng, probe_lat, probe_lng)
                if g_res.get("ok"):
                    g_norm = g_res.get("normal_duration_sec") or free_flow_sec
                    g_traf = g_res.get("traffic_duration_sec")
                    g_dist = g_res.get("distance_m") or probe_dist_m
                    delay_cls = classify_traffic_delay(g_norm, g_traf)
                    curr_spd = round((g_dist / 1000.0) / (g_traf / 3600.0), 1) if (g_dist and g_traf and g_traf > 0) else None
                    free_spd = round((g_dist / 1000.0) / (g_norm / 3600.0), 1) if (g_dist and g_norm and g_norm > 0) else baseline_speed_kmh
                    speed_cls = classify_speed_congestion(free_spd, curr_spd)
                    return {
                        "road_name": road_name,
                        "distance_from_user_m": distance_from_user_m,
                        "probe_distance_m": g_dist,
                        "traffic_data_available": True,
                        "provider": g_res.get("provider", "Google Routes API (Live Traffic)"),
                        "current_speed_kmh": curr_spd,
                        "free_flow_speed_kmh": free_spd,
                        "congestion_percentage": speed_cls["congestion_percentage"],
                        "normal_travel_time_sec": g_norm,
                        "traffic_aware_travel_time_sec": g_traf,
                        "estimated_traffic_delay_sec": delay_cls["delay_sec"],
                        "traffic_condition": delay_cls["condition"],
                        "traffic_condition_label": delay_cls["label"],
                        "interpretation": delay_cls["interpretation"],
                        "is_traffic_aware": True,
                        "q_drive_weight_factor": round(max(1.0, (g_traf / g_norm)), 3) if (g_norm and g_traf and g_norm > 0) else None,
                        "geometry": geometry,
                        "status_message": "Live traffic-aware travel time retrieved from Google Routes API.",
                        "evaluated_at": datetime.now(timezone.utc).isoformat(),
                    }
                google_status = g_res.get("status")
                google_msg = g_res.get("message")
                if google_status in {"PERMISSION_DENIED", "REQUEST_DENIED"}:
                    self._google_denied_until = time.time() + 300.0

            # 3. Honest fallback: OSM road identification + OSRM baseline only (no live traffic)
            reason = (
                f"Live traffic data unavailable ({google_status}: {google_msg}). Configure TOMTOM_API_KEY or enable Google Routes API in backend/.env for live traffic speeds."
                if google_status
                else "Live traffic data unavailable. Configure TOMTOM_API_KEY or enable Google Routes API in backend/.env to retrieve live traffic speed and delay."
            )
            return {
                "road_name": road_name,
                "distance_from_user_m": distance_from_user_m,
                "probe_distance_m": probe_dist_m,
                "traffic_data_available": False,
                "provider": "OpenStreetMap / OSRM Road Baseline",
                "current_speed_kmh": None,
                "free_flow_speed_kmh": baseline_speed_kmh,
                "congestion_percentage": None,
                "normal_travel_time_sec": free_flow_sec,
                "traffic_aware_travel_time_sec": None,
                "estimated_traffic_delay_sec": None,
                "traffic_condition": "UNAVAILABLE",
                "traffic_condition_label": "UNAVAILABLE",
                "interpretation": "OpenStreetMap and OSRM identify the road geometry and baseline free-flow travel time, but do not provide live traffic speeds or congestion delays.",
                "is_traffic_aware": False,
                "q_drive_weight_factor": None,
                "google_api_status": google_status,
                "geometry": geometry,
                "status_message": reason,
                "evaluated_at": datetime.now(timezone.utc).isoformat(),
            }
        finally:
            if own_client:
                await client.aclose()

    async def get_gps_traffic_overview(self, lat: float, lng: float) -> Dict[str, Any]:
        """
        Main GPS monitoring endpoint handler.
        Resolves location name, real nearby roads, and live traffic status for the nearest corridor.
        Uses a short 30s TTL cache for stationary coordinates to avoid redundant API calls.
        """
        cache_key = f"{round(lat, 4)},{round(lng, 4)}"
        now_ts = time.time()
        cached = self._overview_cache.get(cache_key)
        if cached and (now_ts - cached[0]) < self._cache_ttl_sec:
            return {**cached[1], "from_cache": True}

        t_start = time.perf_counter()
        async with httpx.AsyncClient(headers={"User-Agent": self.user_agent}, timeout=10.0) as client:
            rev_geo, nearby_roads = await asyncio.gather(
                self.reverse_geocode_location(lat, lng, client),
                self._discover_nearby_roads(client, lat, lng),
            )

            road_identifiable = bool(nearby_roads) and nearby_roads[0]["distance_from_user_m"] <= 500

            # Evaluate primary road traffic (nearest real road or immediate corridor probe)
            if nearby_roads:
                primary = nearby_roads[0]
                primary_traffic = await self.analyze_road_traffic(
                    lat=lat,
                    lng=lng,
                    road_lat=primary["lat"],
                    road_lng=primary["lng"],
                    road_name=primary["road_name"],
                    client=client,
                    road_geometry=primary.get("geometry"),
                )
            else:
                primary_traffic = await self.analyze_road_traffic(
                    lat=lat,
                    lng=lng,
                    road_lat=lat + 0.006,
                    road_lng=lng + 0.006,
                    road_name="No identifiable road nearby",
                    client=client,
                )

            # Enrich nearby roads list cleanly without spamming upstream quota
            enriched_roads: List[Dict[str, Any]] = []
            for idx, road in enumerate(nearby_roads):
                if idx == 0:
                    enriched_roads.append({
                        **road,
                        "traffic_condition": primary_traffic["traffic_condition"],
                        "traffic_condition_label": primary_traffic["traffic_condition_label"],
                        "current_speed_kmh": primary_traffic.get("current_speed_kmh"),
                        "free_flow_speed_kmh": primary_traffic.get("free_flow_speed_kmh"),
                        "congestion_percentage": primary_traffic.get("congestion_percentage"),
                        "normal_travel_time_sec": primary_traffic["normal_travel_time_sec"],
                        "traffic_aware_travel_time_sec": primary_traffic["traffic_aware_travel_time_sec"],
                        "estimated_traffic_delay_sec": primary_traffic["estimated_traffic_delay_sec"],
                        "is_traffic_aware": primary_traffic["is_traffic_aware"],
                    })
                else:
                    enriched_roads.append({
                        **road,
                        "traffic_condition": "SELECT_TO_CHECK" if (self.tomtom_key or self.api_key) else "UNAVAILABLE",
                        "traffic_condition_label": "Click to inspect" if primary_traffic["traffic_data_available"] else "UNAVAILABLE",
                        "current_speed_kmh": None,
                        "free_flow_speed_kmh": None,
                        "congestion_percentage": None,
                        "normal_travel_time_sec": None,
                        "traffic_aware_travel_time_sec": None,
                        "estimated_traffic_delay_sec": None,
                        "is_traffic_aware": False,
                    })

            elapsed_ms = round((time.perf_counter() - t_start) * 1000.0, 1)

            payload = {
                "success": True,
                "from_cache": False,
                "coordinates": {"lat": round(lat, 6), "lng": round(lng, 6)},
                "current_location_name": rev_geo.get("address"),
                "geocoding_provider": rev_geo.get("provider"),
                "road_identifiable": road_identifiable,
                "primary_traffic": primary_traffic,
                "nearby_roads": enriched_roads,
                "traffic_flow": {
                    "available": False,
                    "value": None,
                    "unit": None,
                    "note": "Traffic flow (vehicles/min or vehicles/hr) requires actual vehicle-count observations. GPS coordinates alone cannot count vehicles; use Analyze Photo/Video for YOLO counts.",
                },
                "classification_thresholds": TRAFFIC_THRESHOLDS,
                "limitations": {
                    "vehicle_counts_available": False,
                    "note": "GPS coordinates alone cannot detect physical vehicle counts or camera-based queue lengths. Use Q-Drive Photo/Video Analysis for YOLO vehicle counts.",
                },
                "future_routing_integration": {
                    "compatible_with": "Q-Drive Weighted TrafficNetworkGraph (Dijkstra & QAOA QUBO)",
                    "traffic_delay_factor": primary_traffic.get("q_drive_weight_factor"),
                    "edge_weight_formula": "effective_edge_time = base_edge_time * traffic_delay_factor (when available)",
                },
                "google_maps_configured": bool(self.api_key),
                "tomtom_configured": bool(self.tomtom_key),
                "last_updated": datetime.now(timezone.utc).isoformat(),
                "processing_ms": elapsed_ms,
            }
            self._overview_cache[cache_key] = (now_ts, payload)
            return payload
