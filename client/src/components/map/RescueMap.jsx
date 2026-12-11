import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import { DANANG_CENTER, STATUS_META } from '../../utils/constants.js';

function createPinIcon(post, isSelected) {
  const meta = STATUS_META[post.status] || STATUS_META.pending;
  const isUrgentActive = post.urgency === 'urgent' && post.status === 'pending';
  const bg = isUrgentActive ? '#DC2626' : meta.color;
  const label = post.category?.slug === 'dog' ? 'C' : post.category?.slug === 'cat' ? 'M' : 'K';

  return L.divIcon({
    className: 'rescue-pin-wrapper',
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    html: `
      <div class="rescue-pin ${isUrgentActive ? 'rescue-pin-pulse' : ''}" style="background:${bg};${
        isSelected ? 'transform:rotate(-45deg) scale(1.22);outline:3px solid #0f172a;' : ''
      }">
        <span class="rescue-pin-inner">${post.isBlurredForViewer ? '?' : label}</span>
      </div>
    `,
  });
}

export function RescueMap({
  posts,
  selectedPostId,
  onSelectPost,
  userLocation,
  radiusKm,
  pickMode,
  onPickLocation,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const clusterRef = useRef(null);
  const userLayerRef = useRef(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DANANG_CENTER,
      zoom: 13,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
    });
    map.addLayer(cluster);

    mapRef.current = map;
    clusterRef.current = cluster;
    userLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Handle manual pin picking on map click
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handler = (e) => {
      if (pickMode && onPickLocation) {
        onPickLocation({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
      }
    };

    map.on('click', handler);
    map.getContainer().style.cursor = pickMode ? 'crosshair' : '';
    return () => {
      map.off('click', handler);
      map.getContainer().style.cursor = '';
    };
  }, [pickMode, onPickLocation]);

  // Sync rescue post markers with clustering
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;

    cluster.clearLayers();

    for (const post of posts) {
      const marker = L.marker([post.latitude, post.longitude], {
        icon: createPinIcon(post, post.id === selectedPostId),
      });

      marker.on('click', () => onSelectPost(post.id));
      const tip = document.createElement('div');
      tip.style.cssText = 'font-size:12px;font-weight:600;max-width:200px;white-space:normal;';
      tip.textContent = post.title;
      marker.bindTooltip(tip, { direction: 'top', offset: [0, -32] });
      cluster.addLayer(marker);
    }
  }, [posts, selectedPostId, onSelectPost]);

  // Fly to selected post
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPostId) return;
    const found = posts.find((p) => p.id === selectedPostId);
    if (found) {
      map.flyTo([found.latitude, found.longitude], Math.max(map.getZoom(), 15), {
        duration: 0.6,
      });
    }
  }, [selectedPostId, posts]);

  // Show user GPS location + search radius circle
  useEffect(() => {
    const layer = userLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    if (!userLocation) return;

    const { lat, lng } = userLocation;
    L.circleMarker([lat, lng], {
      radius: 8,
      fillColor: '#0F766E',
      color: '#ffffff',
      weight: 3,
      fillOpacity: 1,
    })
      .bindTooltip('Vị trí của bạn')
      .addTo(layer);

    if (radiusKm && Number(radiusKm) > 0) {
      L.circle([lat, lng], {
        radius: Number(radiusKm) * 1000,
        color: '#0F766E',
        weight: 1.5,
        fillColor: '#14B8A6',
        fillOpacity: 0.08,
        dashArray: '6 6',
      }).addTo(layer);
    }

    map.flyTo([lat, lng], radiusKm ? 13 : 14, { duration: 0.6 });
  }, [userLocation, radiusKm]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      {pickMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] bg-slate-900 text-white px-4 py-2 rounded-full shadow-lg text-xs sm:text-sm font-semibold flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
          Chạm vào vị trí chính xác trên bản đồ để ghim ca cứu trợ
        </div>
      )}
    </div>
  );
}
