<script lang="ts">
  import { onMount } from 'svelte';

  let { latitude = $bindable<number | null>(null), longitude = $bindable<number | null>(null) } = $props();
  let mapElement: HTMLDivElement;
  let mapError = $state('');

  declare global {
    interface Window {
      L: any;
    }
  }

  const loadLeaflet = async () => {
    if (window.L) return window.L;

    if (!document.querySelector('link[data-leaflet-css]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.dataset.leafletCss = 'true';
      document.head.appendChild(link);
    }

    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-leaflet-js]');
      if (existing) {
        if (window.L) resolve();
        else {
          existing.addEventListener('load', () => resolve(), { once: true });
          existing.addEventListener('error', () => reject(new Error('Map library could not load.')), { once: true });
        }
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.dataset.leafletJs = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Map library could not load.'));
      document.head.appendChild(script);
    });
    return window.L;
  };

  onMount(() => {
    let map: any;
    let marker: any;
    let disposed = false;
    let placeMarker: ((lat: number, lng: number) => void) | undefined;

    const initialize = async () => {
      try {
        const L = await loadLeaflet();
        if (disposed || !mapElement) return;

        const initial = latitude !== null && longitude !== null
          ? [latitude, longitude]
          : [20.5937, 78.9629];

        map = L.map(mapElement).setView(initial, latitude !== null && longitude !== null ? 14 : 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        placeMarker = (lat: number, lng: number) => {
          latitude = Number(lat.toFixed(6));
          longitude = Number(lng.toFixed(6));
          if (!marker) {
            marker = L.marker([lat, lng], { draggable: true }).addTo(map);
            marker.on('dragend', () => {
              const point = marker.getLatLng();
              latitude = Number(point.lat.toFixed(6));
              longitude = Number(point.lng.toFixed(6));
            });
          } else {
            marker.setLatLng([lat, lng]);
          }
        };

        if (latitude !== null && longitude !== null) placeMarker(latitude, longitude);
        map.on('click', (event: any) => placeMarker?.(event.latlng.lat, event.latlng.lng));
        setTimeout(() => map?.invalidateSize(), 100);
      } catch (error) {
        mapError = error instanceof Error ? error.message : 'Map could not be loaded.';
      }
    };

    void initialize();

    return () => {
      disposed = true;
      map?.remove();
    };
  });

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      mapError = 'Location is not supported by this browser.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const L = window.L;
        const map = L?.map ? (mapElement as any)._leaflet_map : null;
        // The map is centred by dispatching the same coordinates through the map's click handler below.
        if (map) map.setView([lat, lng], 16);
        const event = new CustomEvent('trace-location-selected', { detail: { lat, lng } });
        mapElement.dispatchEvent(event);
        mapError = '';
      },
      () => mapError = 'Could not access your location. Allow location permission or select the map manually.'
    );
  };
</script>

<div class="space-y-2">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div>
      <p class="text-sm font-medium text-charcoal">Pin the exact location on the map</p>
      <p class="text-xs text-gray-500">Tap the map to place a marker. Drag it to adjust.</p>
    </div>
    <button type="button" onclick={useCurrentLocation} class="rounded-md border border-outline px-3 py-2 text-xs font-medium text-charcoal hover:bg-paper">
      Use my current location
    </button>
  </div>
  <div bind:this={mapElement} class="z-0 h-72 w-full overflow-hidden rounded-lg border border-outline"></div>
  {#if latitude !== null && longitude !== null}
    <p class="text-xs text-gray-600">Pinned: {latitude}, {longitude}</p>
  {:else}
    <p class="text-xs text-gray-500">No map pin selected yet. You can still enter the location above.</p>
  {/if}
  {#if mapError}
    <p class="text-xs text-red-600">{mapError}</p>
  {/if}
</div>
