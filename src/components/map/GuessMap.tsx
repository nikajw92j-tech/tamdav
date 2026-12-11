"use client";

import dynamic from "next/dynamic";
import type { LeafletMapProps } from "./LeafletMap";

// Leaflet touches `window`, so the map only ever renders in the browser.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center bg-[#0b1222]">
      <div className="skeleton size-full !rounded-none" />
    </div>
  ),
});

export function GuessMap(props: LeafletMapProps) {
  return <LeafletMap {...props} />;
}

export type { MapPair } from "./LeafletMap";
