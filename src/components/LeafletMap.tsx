import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2 } from 'lucide-react';
import { DEFAULT_MAP_CENTER, HazardCategory, HazardReport, LatLng } from '../data/demoHazards';
import { getSeverityColor, roundCoord } from '../lib/hazards';
import { getHazardPinSvg } from './HazardIcon';

interface LeafletMapProps {
  hazards: HazardReport[];
  selectedId: string | null;
  draftCoords: LatLng | null;
  focusCoords: LatLng | null;
  onSelectHazard: (id: string) => void;
  onPlaceDraftPin: (coords: LatLng) => void;
}

function createPinIcon(
  color: string,
  category: HazardCategory | null,
  isSelected: boolean,
  isDraft = false
): L.DivIcon {
  const size = isDraft ? 28 : isSelected ? 36 : 30;
  const border = isDraft
    ? '2px dashed #ffffff'
    : isSelected
    ? '3px solid #141b1e'
    : '2px solid #ffffff';

  const inner =
    isDraft || !category
      ? `<span style="width:8px;height:8px;border-radius:999px;background:#ffffff;"></span>`
      : `<svg width="${isSelected ? 17 : 15}" height="${isSelected ? 17 : 15}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${getHazardPinSvg(
          category
        )}</svg>`;

  return L.divIcon({
    className: 'roadsense-pin-wrapper',
    html: `<span class="roadsense-pin ${isSelected ? 'selected' : ''}" style="
      width:${size}px;
      height:${size}px;
      background:${color};
      border:${border};
    ">${inner}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function LeafletMap({
  hazards,
  selectedId,
  draftCoords,
  focusCoords,
  onSelectHazard,
  onPlaceDraftPin,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const onPlaceDraftPinRef = useRef(onPlaceDraftPin);
  const onSelectHazardRef = useRef(onSelectHazard);

  onPlaceDraftPinRef.current = onPlaceDraftPin;
  onSelectHazardRef.current = onSelectHazard;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);
    const draftLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onPlaceDraftPinRef.current({
        lat: roundCoord(e.latlng.lat),
        lng: roundCoord(e.latlng.lng),
      });
    });

    mapRef.current = map;
    markerLayerRef.current = markerLayer;
    draftLayerRef.current = draftLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const h of hazards) {
      const isSelected = h.id === selectedId;
      const marker = L.marker([h.coords.lat, h.coords.lng], {
        icon: createPinIcon(getSeverityColor(h.severity), h.category, isSelected),
        title: `${h.category} at ${h.location} (${h.severity} severity)`,
        alt: `${h.category} at ${h.location} (${h.severity} severity)`,
        zIndexOffset: isSelected ? 1000 : 0,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectHazardRef.current(h.id);
      });

      marker.addTo(layer);
    }
  }, [hazards, selectedId]);

  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (draftCoords) {
      L.marker([draftCoords.lat, draftCoords.lng], {
        icon: createPinIcon('#0e3b43', null, false, true),
        title: 'New hazard pin location',
        interactive: false,
        zIndexOffset: 1500,
      }).addTo(layer);
    }
  }, [draftCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.setView([focusCoords.lat, focusCoords.lng], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [focusCoords]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    if (hazards.length === 0) {
      map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 13, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(hazards.map((h) => [h.coords.lat, h.coords.lng]));
    if (draftCoords) bounds.extend([draftCoords.lat, draftCoords.lng]);
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15, animate: true });
  };

  return (
    <div className="map-frame">
      <div
        ref={containerRef}
        className="leaflet-map-container"
        aria-label="Interactive OpenStreetMap road hazard map. Click empty space to place a pin for a new report."
      />
      <div className="map-floating-controls">
        <button
          type="button"
          className="map-chip-btn"
          onClick={handleFitAll}
          aria-label="Fit map to all visible hazard pins"
        >
          <Maximize2 size={13} aria-hidden="true" />
          Fit all
        </button>
      </div>
      <div className="map-hint">
        {draftCoords
          ? `New pin: ${draftCoords.lat.toFixed(4)}, ${draftCoords.lng.toFixed(4)} — click map to move`
          : 'Click map to place a hazard pin'}
      </div>
    </div>
  );
}
