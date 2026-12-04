import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const MEDIA_BASE_URL = (
  import.meta.env.VITE_MEDIA_BASE_URL ||
  (API_BASE_URL === '/api' ? '' : API_BASE_URL.replace(/\/api$/, ''))
).replace(/\/$/, '');

export const getMediaUrl = (path) => `${MEDIA_BASE_URL}${path}`;

export const uploadMedia = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post(`${API_BASE_URL}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const analyzeImage = async (fileId) => {
  const response = await axios.post(`${API_BASE_URL}/analyze/image`, null, {
    params: { file_id: fileId },
  });
  return response.data;
};

export const analyzeVideo = async (fileId) => {
  const response = await axios.post(`${API_BASE_URL}/analyze/video`, null, {
    params: { file_id: fileId },
  });
  return response.data;
};

export const getDefaultNetwork = async () => {
  const response = await axios.get(`${API_BASE_URL}/traffic/network/default`);
  return response.data;
};

export const calculateMapRoute = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/routes/calculate`, payload);
  return response.data;
};

export const reverseGeocodeLocation = async (lat, lng) => {
  const response = await axios.get(`${API_BASE_URL}/routes/reverse-geocode`, {
    params: { lat, lng }
  });
  return response.data;
};

export const searchMapPlaces = async (q, lat = null, lng = null, signal = undefined) => {
  const params = { q };
  if (lat != null && lng != null) {
    params.lat = lat;
    params.lng = lng;
  }
  const response = await axios.get(`${API_BASE_URL}/routes/search-places`, {
    params,
    signal,
  });
  return response.data;
};

export const getPlaceDetails = async (placeId) => {
  const response = await axios.get(`${API_BASE_URL}/routes/place-details`, {
    params: { place_id: placeId },
  });
  return response.data;
};

export const updateTrafficEdge = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/routes/traffic/update-edge`, payload);
  return response.data;
};

export const optimizeSignalClassical = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/optimize/signal/classical`, payload);
  return response.data;
};

export const optimizeSignalQAOA = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/optimize/signal/qaoa`, payload);
  return response.data;
};

export const optimizeRouteClassical = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/optimize/route/classical`, payload);
  return response.data;
};

export const optimizeRouteQAOA = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/optimize/route/qaoa`, payload);
  return response.data;
};

export const compareOptimizers = async (payload) => {
  const response = await axios.post(`${API_BASE_URL}/compare`, payload);
  return response.data;
};

export const runFullDemo = async () => {
  const response = await axios.get(`${API_BASE_URL}/demo/run`);
  return response.data;
};

export const getGpsNearbyTraffic = async (lat, lng) => {
  const response = await axios.get(`${API_BASE_URL}/gps/nearby-traffic`, {
    params: { lat, lng },
  });
  return response.data;
};

export const getGpsRoadTraffic = async (lat, lng, road) => {
  const response = await axios.get(`${API_BASE_URL}/gps/road-traffic`, {
    params: {
      lat,
      lng,
      road_lat: road.lat,
      road_lng: road.lng,
      road_name: road.road_name,
    },
  });
  return response.data;
};

export const getGpsTrafficHistory = async (date = null, limit = 50) => {
  const params = { limit };
  if (date) params.date = date;
  const response = await axios.get(`${API_BASE_URL}/gps/history`, { params });
  return response.data;
};
