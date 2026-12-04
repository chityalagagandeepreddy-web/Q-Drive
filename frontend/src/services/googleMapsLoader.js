/**
 * Shared Google Maps JavaScript SDK loader using existing VITE_GOOGLE_MAPS_API_KEY
 * from environment variables (.env). Never hardcodes API keys in source code.
 */

let loadPromise = null;
let authFailed = false;
const authListeners = new Set();

export function getGoogleMapsApiKey() {
  return import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
}

export function onGoogleMapsAuthFailure(callback) {
  authListeners.add(callback);
  if (authFailed) callback();
  return () => authListeners.delete(callback);
}

export function loadGoogleMapsSdk() {
  if (authFailed) {
    return Promise.reject(new Error('Google Maps authentication failed for the configured API key.'));
  }

  if (typeof window !== 'undefined' && window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set in frontend environment variables.'));
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((cb) => cb());
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
      reject(new Error('Google Maps API key authentication failed (check API activation or billing).'));
    };

    const existingScript = document.querySelector('script[data-qdrive-gmaps="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if (window.google?.maps && !authFailed) resolve(window.google.maps);
        else reject(new Error('Google Maps SDK failed to initialize.'));
      });
      existingScript.addEventListener('error', () => {
        reject(new Error('Failed to load Google Maps script (network or blocked).'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.qdriveGmaps = 'true';

    script.onload = () => {
      if (authFailed) {
        reject(new Error('Google Maps authentication failed.'));
        return;
      }
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error('Google Maps library loaded without maps object.'));
      }
    };

    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Network error while loading Google Maps JavaScript API.'));
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}
