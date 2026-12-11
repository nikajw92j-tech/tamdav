"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";

export interface MapPair {
  guess: LatLng;
  actual: LatLng;
  label?: string;
}

export interface LeafletMapProps {
  guess?: LatLng | null;
  onGuess?: (p: LatLng) => void;
  pairs?: MapPair[];
  /** Single marker without a guess (e.g. admin coordinate picker). */
  marker?: LatLng | null;
  interactive?: boolean;
  className?: string;
  initialCenter?: LatLng;
  initialZoom?: number;
}

// Default: Esri's dark gray canvas (no API key) with a separate English label layer on top.
// Set NEXT_PUBLIC_MAP_TILE_URL to use your own provider instead (then no extra label layer is drawn).
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const CUSTOM_TILES = !!process.env.NEXT_PUBLIC_MAP_TILE_URL;
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || `${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`;
const LABELS_URL = CUSTOM_TILES
  ? null
  : "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const TILE_MAX_ZOOM = CUSTOM_TILES ? 19 : 16;
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  'Tiles &copy; <a href="https://www.esri.com">Esri</a> &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function pinIcon(kind: "guess" | "actual", label?: string) {
  const color = kind === "guess" ? "#2f7bff" : "#22d3ee";
  const inner = kind === "guess" ? "#e8eef9" : "#04060c";
  const text = label
    ? `<text x="16" y="17.5" text-anchor="middle" font-size="9" font-weight="700" font-family="Inter,sans-serif" fill="${inner}">${label}</text>`
    : `<circle cx="16" cy="14" r="4" fill="${inner}"/>`;
  return L.divIcon({
    className: "wai-pin",
    iconSize: [32, 42],
    iconAnchor: [16, 40],
    tooltipAnchor: [0, -36],
    html: `<svg width="32" height="42" viewBox="0 0 32 42" style="filter:drop-shadow(0 6px 10px rgba(0,0,0,.55))"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 26.4 14.2 39.7 14.8 40.3a1.7 1.7 0 0 0 2.4 0C17.8 39.7 31 26.4 31 15.8 31 7.6 24.3 1 16 1Z" fill="${color}" stroke="rgba(255,255,255,.85)" stroke-width="1.5"/>${text}</svg>`,
  });
}

/** Shift the actual location by ±360° so the connecting line takes the short way around. */
function nearestCopy(from: LatLng, to: LatLng): LatLng {
  let lng = to.lng;
  while (lng - from.lng > 180) lng -= 360;
  while (lng - from.lng < -180) lng += 360;
  return { lat: to.lat, lng };
}

function ClickHandler({ onGuess }: { onGuess: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      const w = e.latlng.wrap();
      onGuess({ lat: Math.max(-90, Math.min(90, w.lat)), lng: Math.max(-180, Math.min(180, w.lng)) });
    },
  });
  return null;
}

function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function FitTo({ points }: { points: LatLng[] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (points.length === 0) return;
    const run = () => {
      map.invalidateSize({ pan: false });
      if (points.length === 1) map.flyTo([points[0]!.lat, points[0]!.lng], Math.max(map.getZoom(), 5), { duration: 0.8 });
      else map.flyToBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 9, duration: 1.1 });
    };
    const t = setTimeout(run, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the points change
  }, [key, map]);
  return null;
}

export default function LeafletMap({
  guess,
  onGuess,
  pairs,
  marker,
  interactive = true,
  className,
  initialCenter = { lat: 20, lng: 0 },
  initialZoom = 2,
}: LeafletMapProps) {
  const guessIcon = useMemo(() => pinIcon("guess"), []);
  const actualIcon = useMemo(() => pinIcon("actual"), []);
  const containerRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(
    () => (pairs ?? []).map((p) => ({ ...p, actualShown: nearestCopy(p.guess, p.actual) })),
    [pairs],
  );
  const fitPoints = useMemo(
    () => (lines.length ? lines.flatMap((l) => [l.guess, l.actualShown]) : marker ? [marker] : []),
    [lines, marker],
  );

  return (
    <div ref={containerRef} className={cn("relative size-full overflow-hidden", className)}>
      <MapContainer
        center={[initialCenter.lat, initialCenter.lng]}
        zoom={initialZoom}
        minZoom={1}
        maxZoom={18}
        worldCopyJump
        maxBounds={[[-88, -540], [88, 540]]}
        maxBoundsViscosity={0.8}
        className={cn("size-full", !interactive && "map-readonly")}
        attributionControl
        zoomControl
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxNativeZoom={TILE_MAX_ZOOM} />
        {LABELS_URL && <TileLayer url={LABELS_URL} maxNativeZoom={TILE_MAX_ZOOM} zIndex={2} />}
        <AutoResize />
        {interactive && onGuess && <ClickHandler onGuess={onGuess} />}
        {guess && !pairs?.length && <Marker position={[guess.lat, guess.lng]} icon={guessIcon} />}
        {marker && <Marker position={[marker.lat, marker.lng]} icon={actualIcon} />}
        {lines.map((l, i) => (
          <PairLayer key={i} pair={l} guessIcon={l.label ? pinIcon("guess", l.label) : guessIcon} actualIcon={l.label ? pinIcon("actual", l.label) : actualIcon} />
        ))}
        <FitTo points={fitPoints} />
      </MapContainer>
    </div>
  );
}

function PairLayer({
  pair,
  guessIcon,
  actualIcon,
}: {
  pair: MapPair & { actualShown: LatLng };
  guessIcon: L.DivIcon;
  actualIcon: L.DivIcon;
}) {
  return (
    <>
      <Polyline
        positions={[
          [pair.guess.lat, pair.guess.lng],
          [pair.actualShown.lat, pair.actualShown.lng],
        ]}
        pathOptions={{ color: "#e8eef9", weight: 2.5, opacity: 0.85, dashArray: "6 8" }}
      />
      <Marker position={[pair.guess.lat, pair.guess.lng]} icon={guessIcon}>
        <Tooltip direction="top">Your guess</Tooltip>
      </Marker>
      <Marker position={[pair.actualShown.lat, pair.actualShown.lng]} icon={actualIcon}>
        <Tooltip direction="top">Actual location</Tooltip>
      </Marker>
    </>
  );
}
