import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_MAP_CENTER, HazardReport, LatLng } from '../data/demoHazards';
import { getSeverityColor, roundCoord } from '../lib/hazards';

interface LeafletMapProps {
  hazards: HazardReport[];
  selectedId: string | null;
  draftCoords: LatLng | null;
  focusCoords: LatLng | null;
  onSelectHazard: (id: string) => void;
  onPlaceDraftPin: (coords: LatLng) => void;
}

function createPinIcon(color: string, isSelected: boolean, isDraft = false): L.DivIcon {
  const size = isDraft ? 26 : isSelected ? 32 : 26;
  const border = isDraft
    ? '2px dashed #ffffff'
    : isSelected
    ? '3px solid #0f172a'
    : '2px solid #ffffff';

  return L.divIcon({
    className: 'roadsense-pin-wrapper',
    html: `<span style="
      display:flex;
      align-items:center;
      justify-content:center;
      width:${size}px;
      height:${size}px;
      border-radius:999px;
      background:${color};
      border:${border};
      box-shadow:0 2px 6px rgba(15,23,42,0.32);
    "><span style="
      width:${isDraft ? 6 : 8}px;
      height:${isDraft ? 6 : 8}px;
      border-radius:999px;
      background:#ffffff;
    "></span></span>`,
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
        icon: createPinIcon(getSeverityColor(h.severity), isSelected),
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
        icon: createPinIcon('#0f172a', false, true),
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

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={containerRef}
        className="leaflet-map-container"
        aria-label="Interactive OpenStreetMap road hazard map. Click empty space to place a pin for a new report."
      />
      <div className="map-hint">
        {draftCoords
          ? `New pin: ${draftCoords.lat.toFixed(4)}, ${draftCoords.lng.toFixed(4)} — click map to move`
          : 'Click map to place a new hazard pin'}
      </div>
    </div>
  );
}
