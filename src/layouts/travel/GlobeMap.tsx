import { GeoJSONSource, LngLatBounds, Map as MapLibreMap, setWorkerUrl, type MapGeoJSONFeature } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { Maximize, Minus, Plus } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { FeatureCollection, Point } from "geojson";
import { useMotion } from "../../hooks/useMotion";
import { countries, home, malaysiaStates, type TravelCountry, type TravelRegion } from "./data";
import type { TravelMapProps } from "./TravelMap";

setWorkerUrl(workerUrl);

const base = `${import.meta.env.BASE_URL}travel/`;
const countryCodes = countries.filter(({ status }) => status !== "transit").map(({ code }) => code);
const visitedStateCodes = malaysiaStates.filter(({ visited }) => visited).map(({ code }) => code);
const homeCoordinates: [number, number] = [102, 4];
const globeZoom = (width: number) => width < 320 ? .85 : width < 560 ? 1.15 : 1.8;
const interactiveLayers = ["travel-pins", "travel-state-fill", "travel-country-fill"];
const countryLayers = ["travel-country-fill", "travel-country-outline", "travel-country-selected"];

export type TravelProjection = "globe" | "mercator";

interface GlobeMapProps extends TravelMapProps {
  projection: TravelProjection;
  onUnavailable: () => void;
}

function addTravelLayers(map: MapLibreMap) {
  const firstLabel = map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  map.addSource("travel-countries", { type: "geojson", data: `${base}visited.json` });
  map.addLayer({
    id: "travel-country-fill", source: "travel-countries", type: "fill",
    filter: ["in", ["get", "code"], ["literal", countryCodes]],
    paint: { "fill-color": "#e8ad5d", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 1, .68, 4.5, .59, 8, .28, 12, .14] },
  }, firstLabel);
  map.addLayer({
    id: "travel-country-outline", source: "travel-countries", type: "line",
    filter: ["in", ["get", "code"], ["literal", countryCodes]],
    paint: { "line-color": "#eab872", "line-opacity": .9, "line-width": ["interpolate", ["linear"], ["zoom"], 1, .85, 5, 1.25] },
  }, firstLabel);
  map.addLayer({
    id: "travel-country-selected", source: "travel-countries", type: "line",
    filter: ["==", ["get", "code"], ""],
    paint: { "line-color": "#ffdfaa", "line-width": 2.4 },
  }, firstLabel);
  map.addSource("travel-states", { type: "geojson", data: `${base}malaysia.json` });
  map.addLayer({
    id: "travel-state-fill", source: "travel-states", type: "fill", layout: { visibility: "none" },
    paint: {
      "fill-color": ["case", ["in", ["get", "code"], ["literal", visitedStateCodes]], "#d49b56", "#17383b"],
      "fill-opacity": .63,
    },
  }, firstLabel);
  map.addLayer({
    id: "travel-state-outline", source: "travel-states", type: "line", layout: { visibility: "none" },
    paint: { "line-color": "#e5c89e", "line-width": 1 },
  }, firstLabel);
  map.addLayer({
    id: "travel-state-selected", source: "travel-states", type: "line", layout: { visibility: "none" },
    paint: { "line-color": "#fff1d7", "line-width": 2.5 },
  });
  map.addSource("travel-points", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "travel-pins", source: "travel-points", type: "circle", paint: {
      "circle-color": ["case", ["==", ["get", "status"], "transit"], "#142427", ["get", "active"], "#fff3d9", "#efbd7a"],
      "circle-stroke-color": ["case", ["==", ["get", "status"], "transit"], "#eac18b", "#382619"],
      "circle-stroke-width": ["case", ["get", "active"], 2.5, 1.5],
      "circle-radius": ["case", ["get", "active"], 7, ["==", ["get", "status"], "home"], 6, 4.5],
    },
  });
  map.addLayer({
    id: "travel-pin-labels", source: "travel-points", type: "symbol",
    filter: ["any", ["get", "active"], ["==", ["get", "status"], "home"]],
    layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 13, "text-anchor": "top", "text-offset": [0, .82], "text-allow-overlap": true },
    paint: { "text-color": "#fff1d8", "text-halo-color": "#172223", "text-halo-width": 1.4 },
  });
}

function getPoints(country: TravelCountry | undefined, region: TravelRegion | undefined, selectedPlace: string | undefined, showStopovers: boolean): FeatureCollection<Point> {
  const visible = country ? [country] : countries.filter(({ code, status }) =>
    (!region || region.codes.includes(code)) && (status !== "transit" || showStopovers));
  return {
    type: "FeatureCollection",
    features: visible.flatMap((item) => {
      const places = item.status === "home"
        ? country ? [] : [{ name: home.name, coordinates: homeCoordinates }]
        : item.places;
      return places.flatMap(({ name, coordinates }) => coordinates ? [{
        type: "Feature" as const, geometry: { type: "Point" as const, coordinates },
        properties: { name, country: item.code, status: item.status, active: name === selectedPlace },
      }] : []);
    }),
  };
}

function focusMap(map: MapLibreMap, country: TravelCountry | undefined, region: TravelRegion | undefined, selectedPlace: string | undefined, projection: TravelProjection, motion: boolean) {
  const duration = motion ? 950 : 0;
  const width = map.getContainer().clientWidth;
  const mobile = width < 560;
  const coordinates = country?.places.find(({ name }) => name === selectedPlace)?.coordinates;
  if (coordinates) {
    map.flyTo({ center: coordinates, zoom: country?.status === "transit" ? 8 : 6.6, duration, bearing: 0,
      offset: mobile ? [0, -12] : [62, -24] });
    return;
  }
  const padding = mobile ? { top: 55, bottom: 60, left: 26, right: 26 } : { top: 65, bottom: 110, left: 95, right: 65 };
  if (country?.status === "home") {
    map.fitBounds([[99.5, .7], [119.8, 7.8]], { padding, maxZoom: 5, duration, bearing: 0 });
    return;
  }
  const markers = getPoints(country, region, undefined, true).features;
  if ((country || region) && markers.length > 1) {
    const bounds = new LngLatBounds();
    for (const { geometry } of markers) bounds.extend(geometry.coordinates as [number, number]);
    map.fitBounds(bounds, { padding, maxZoom: country ? 6 : 4.8, duration, bearing: 0 });
    return;
  }
  map.flyTo({
    center: projection === "globe" ? [80, 24] : [32, 23],
    zoom: projection === "globe" ? globeZoom(width) : mobile ? 0 : 1,
    duration, bearing: 0,
  });
}

export default function GlobeMap({ country, region, selectedPlace, showStopovers, projection, selectCountry, selectPlace, onUnavailable }: GlobeMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { shouldAnimate } = useMotion();
  const cameraPlace = country?.status === "home" ? undefined : selectedPlace;
  const unavailable = useEffectEvent(onUnavailable);
  const selectFeature = useEffectEvent((feature: MapGeoJSONFeature) => {
    if (feature.layer.id === "travel-state-fill") {
      const state = malaysiaStates.find(({ code }) => code === feature.properties.code);
      if (state) selectPlace(state.name);
      return;
    }
    const pin = feature.layer.id === "travel-pins";
    const next = countries.find(({ code }) => code === (pin ? feature.properties.country : feature.properties.code));
    if (!next) return;
    if (pin && next === country) selectPlace(feature.properties.name as string);
    else selectCountry(next, pin && next !== home ? feature.properties.name as string : undefined);
  });

  useEffect(() => {
    if (!container.current) return;
    let instance: MapLibreMap;
    const width = container.current.clientWidth;
    try {
      instance = new MapLibreMap({
        container: container.current, style: `${base}map-style.json`,
        center: [80, 24], zoom: globeZoom(width), minZoom: 0, maxZoom: 13,
        scrollZoom: false, cooperativeGestures: true, attributionControl: { compact: true },
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
    } catch {
      unavailable();
      return;
    }
    map.current = instance;
    const timeout = window.setTimeout(unavailable, 10000);
    instance.once("load", () => {
      try {
        addTravelLayers(instance);
      } catch {
        unavailable();
        return;
      }
      window.clearTimeout(timeout);
      setLoaded(true);
    });
    instance.on("click", (event) => {
      const layers = interactiveLayers.filter((id) => instance.getLayer(id));
      const features = instance.queryRenderedFeatures(event.point, { layers });
      const feature = features.find(({ layer }) => layer.id === "travel-pins") ?? features[0];
      if (feature) selectFeature(feature);
    });
    instance.on("mousemove", (event) => {
      const layers = interactiveLayers.filter((id) => instance.getLayer(id));
      if (!layers.length) return;
      instance.getCanvas().style.cursor = instance.queryRenderedFeatures(event.point, { layers }).length ? "pointer" : "";
    });
    return () => {
      window.clearTimeout(timeout);
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!loaded || !instance) return;
    const isHome = country?.status === "home";
    for (const layer of countryLayers) {
      instance.setLayoutProperty(layer, "visibility", isHome ? "none" : "visible");
    }
    instance.setFilter("travel-country-selected", ["==", ["get", "code"], country?.status === "visited" ? country.code : ""]);
    for (const layer of ["travel-state-fill", "travel-state-outline", "travel-state-selected"]) {
      instance.setLayoutProperty(layer, "visibility", isHome ? "visible" : "none");
    }
    instance.setFilter("travel-state-selected", ["==", ["get", "code"], malaysiaStates.find(({ name }) => name === selectedPlace)?.code ?? ""]);
    instance.getSource<GeoJSONSource>("travel-points")?.setData(getPoints(country, region, selectedPlace, showStopovers));
  }, [country, loaded, region, selectedPlace, showStopovers]);

  useEffect(() => {
    const instance = map.current;
    if (!loaded || !instance) return;
    if (instance.getProjection()?.type !== projection) instance.setProjection({ type: projection });
    focusMap(instance, country, region, cameraPlace, projection, shouldAnimate);
  }, [cameraPlace, country, loaded, projection, region, shouldAnimate]);

  return (
    <>
      <div className="travel-globe" ref={container} aria-label="Map of visited places" />
      {!loaded && <p className="travel-globe__loading" role="status">Loading map…</p>}
      {loaded && <div className="travel-globe__controls" role="group" aria-label="Map controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => map.current?.zoomIn({ duration: shouldAnimate ? 260 : 0 })}><Plus aria-hidden="true" /></button>
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => map.current?.zoomOut({ duration: shouldAnimate ? 260 : 0 })}><Minus aria-hidden="true" /></button>
        <button type="button" aria-label="Reset map position and zoom" title="Reset map position and zoom"
          onClick={() => { if (map.current) focusMap(map.current, country, region, selectedPlace, projection, shouldAnimate); }}><Maximize aria-hidden="true" /></button>
      </div>}
    </>
  );
}
