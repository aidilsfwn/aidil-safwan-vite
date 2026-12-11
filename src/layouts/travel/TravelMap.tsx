import { geoEqualEarth, geoPath } from "d3-geo";
import { motion } from "framer-motion";
import type { FeatureCollection, Geometry } from "geojson";
import { Maximize, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useMotion } from "../../hooks/useMotion";
import { countries, malaysiaStates, type TravelCountry, type TravelRegion } from "./data";

type Boundaries = FeatureCollection<Geometry, { code: string }>;
type MapName = "world" | "malaysia";

const projection = geoEqualEarth().rotate([-30, 0]);
const path = geoPath(projection).digits(2);
const grid = path({ type: "MultiLineString", coordinates: [-60, -30, 0, 30, 60].map((lat) =>
  Array.from({ length: 181 }, (_, index) => [index * 2 - 180, lat])) });
const minZoom = 0.65;
const maxZoom = 5;
const defaultCamera = { zoom: 1, x: 0, y: 0 };

const boundaryRequests = new Map<MapName, Promise<Boundaries>>();

function loadBoundaries(name: MapName) {
  const existing = boundaryRequests.get(name);
  if (existing) return existing;
  const getBoundaries = async (file: string): Promise<Boundaries> => {
    const response = await fetch(`${import.meta.env.BASE_URL}travel/${file}.json`);
    if (!response.ok) throw new Error("Map boundaries unavailable");
    return response.json() as Promise<Boundaries>;
  };
  const request = (name === "malaysia" ? getBoundaries(name) :
    Promise.all([getBoundaries("world"), getBoundaries("visited")]).then(([world, visited]) => {
      const codes = new Set(visited.features.map(({ id }) => id));
      return { ...world, features: [...world.features.filter(({ id }) => !codes.has(id)), ...visited.features] };
    }))
    .catch((error: unknown) => {
      boundaryRequests.delete(name);
      throw error;
    });
  boundaryRequests.set(name, request);
  return request;
}

export interface TravelMapProps {
  country?: TravelCountry;
  region?: TravelRegion;
  selectedPlace?: string;
  showStopovers: boolean;
  selectCountry: (country: TravelCountry, place?: string) => void;
  selectPlace: (name: string) => void;
}

export default function TravelMap({ country, region, selectedPlace, showStopovers, selectCountry, selectPlace }: TravelMapProps) {
  const { shouldAnimate } = useMotion();
  const isHome = country?.status === "home";
  const mapName = isHome ? "malaysia" : "world";
  const [loaded, setLoaded] = useState<Partial<Record<MapName, Boundaries | "error">>>({});
  const boundaries = loaded[mapName];
  const view = country?.code ?? region?.id ?? "world";
  const [cameraState, setCamera] = useState({ ...defaultCamera, view });
  const [isDragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; mapX: number; mapY: number; scale: number } | null>(null);
  const suppressClick = useRef(false);
  if (cameraState.view !== view) setCamera({ ...defaultCamera, view });
  const camera = cameraState.view === view ? cameraState : defaultCamera;

  useEffect(() => {
    if (boundaries) return;
    let active = true;
    loadBoundaries(mapName).then(
      (data) => { if (active) setLoaded((current) => ({ ...current, [mapName]: data })); },
      () => { if (active) setLoaded((current) => ({ ...current, [mapName]: "error" })); },
    );
    return () => { active = false; };
  }, [boundaries, mapName]);

  const features = useMemo(() => boundaries && boundaries !== "error"
    ? boundaries.features.map((feature) => ({ feature, outline: path(feature) ?? "" }))
    : [], [boundaries]);

  if (!boundaries) return <p className="travel-map-message" role="status">Loading map…</p>;
  if (boundaries === "error") return <p className="travel-map-message" role="status">Map unavailable. You can still browse every place in the list.</p>;

  const visibleCountries = country ? [country] : countries.filter(({ code }) => !region || region.codes.includes(code));
  const markers = visibleCountries
    .filter((item) => item.status !== "transit" || showStopovers || item === country)
    .flatMap((item) => (
      item.status === "home"
        ? [{ country: item, name: "Malaysia · Home", coordinates: [102, 4] as [number, number] }]
        : item.places.flatMap((place) => place.coordinates ? [{ country: item, name: place.name, coordinates: place.coordinates }] : [])
    ));
  const focusGeometry = features.find(({ feature }) => feature.id === country?.code)?.feature.geometry;
  const frame = !isHome && ((country && (focusGeometry || markers.length)) || region)
    ? path.bounds({
      type: "GeometryCollection",
      geometries: [
        ...(country?.status !== "transit" && focusGeometry ? [focusGeometry] : []),
        { type: "MultiPoint", coordinates: markers.map(({ coordinates }) => coordinates) },
      ],
    })
    : path.bounds(boundaries);
  const [[left, top], [right, bottom]] = frame;
  const padding = country || region ? Math.max(isHome ? 4 : 8, (right - left) * 0.1, (bottom - top) * 0.14) : 20;
  const width = right - left + padding * 2;
  const height = bottom - top + padding * 2;
  const unit = Math.min(width, height * 2.15) / (460 * camera.zoom);
  const visibleWidth = width / camera.zoom;
  const visibleHeight = height / camera.zoom;
  const viewBox = `${(left + right - visibleWidth) / 2 + camera.x} ${(top + bottom - visibleHeight) / 2 + camera.y} ${visibleWidth} ${visibleHeight}`;

  function pan(x: number, y: number) {
    setCamera({
      view,
      zoom: camera.zoom,
      x: Math.max(-width * .85, Math.min(width * .85, x)),
      y: Math.max(-height * .85, Math.min(height * .85, y)),
    });
  }

  function zoom(factor: number) {
    setCamera({ ...camera, view, zoom: Math.max(minZoom, Math.min(maxZoom, camera.zoom * factor)) });
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix?.a) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, mapX: camera.x, mapY: camera.y, scale: matrix.a };
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!suppressClick.current && Math.hypot(x, y) < 5) return;
    if (!suppressClick.current) event.currentTarget.setPointerCapture(event.pointerId);
    suppressClick.current = true;
    setDragging(true);
    pan(start.mapX - x / start.scale, start.mapY - y / start.scale);
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  return (
    <>
      <motion.svg aria-hidden="true" className={`travel-svg${isDragging ? " is-dragging" : ""}${camera.zoom > 1 ? " is-zoomed" : ""}`} initial={false}
        animate={{ viewBox }} transition={{ duration: shouldAnimate && !isDragging ? .45 : 0, ease: [.22, 1, .36, 1] }}
        onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
        onPointerLeave={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) endDrag(event); }}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}>
        {!isHome && <path d={grid ?? ""} className="travel-gridlines" vectorEffect="non-scaling-stroke" />}
        {features.map(({ feature, outline }) => {
          const placeCountry = countries.find(({ code, status }) => code === feature.id && status !== "transit" && (!region || region.codes.includes(code) || code === country?.code));
          const state = isHome ? malaysiaStates.find(({ code }) => code === feature.id) : undefined;
          const color = state ? state.visited ? "visited" : "unvisited" : placeCountry?.status ?? "land";
          const selected = state ? state.name === selectedPlace : placeCountry !== undefined && placeCountry.code === country?.code;
          return <path key={feature.id} d={outline}
            className={`travel-boundary travel-boundary--${color}${selected ? " is-selected" : ""}`}
            vectorEffect="non-scaling-stroke"
            onClick={state ? () => selectPlace(state.name) : placeCountry ? () => selectCountry(placeCountry) : undefined}
          ><title>{state ? `${state.name} · ${state.visited ? "Visited" : "Still to visit"}` : placeCountry?.name}</title></path>;
        })}
        {isHome && (() => {
          const [x, y] = projection([113.4, 2.55])!;
          return <text x={x} y={y} className="travel-svg-label" textAnchor="middle" fontSize={unit * 14}>Sarawak</text>;
        })()}
        {!isHome && markers.sort((first, second) => Number(first.name === selectedPlace) - Number(second.name === selectedPlace))
          .map((marker) => {
            const [x, y] = projection(marker.coordinates)!;
            const active = marker.name === selectedPlace;
            const home = marker.country.status === "home";
            const rightAligned = x > left + (right - left) * .65 && !home;
            const labelY = y + unit * (home ? 3 : -9);
            return (
              <g key={marker.name} className={`travel-marker travel-marker--${marker.country.status}${active ? " is-selected" : ""}`}
                onClick={() => country ? selectPlace(marker.name) : selectCountry(marker.country, home ? undefined : marker.name)}>
                <title>{marker.name}</title>
                <circle cx={x} cy={y} r={unit * (home ? 13 : 7)} className="travel-marker__hit" />
                {home && <circle cx={x} cy={y} r={unit * 11} className="travel-marker__halo" vectorEffect="non-scaling-stroke" />}
                {(active || home) && <circle cx={x} cy={y} r={unit * 6} className="travel-marker__ring" vectorEffect="non-scaling-stroke" />}
                <circle cx={x} cy={y} r={unit * (active || home ? 3.3 : 2.5)} className="travel-marker__dot" vectorEffect="non-scaling-stroke" />
                <text x={x + unit * (rightAligned ? -5 : 8)} y={labelY}
                  textAnchor={rightAligned ? "end" : "start"} fontSize={unit * 11}
                  className={`travel-svg-label${home || active ? "" : " travel-svg-label--hover"}`}>{home ? "Malaysia" : marker.name}</text>
              </g>
            );
          })}
      </motion.svg>
      <div className="travel-map-controls" role="group" aria-label="Map controls"
        onKeyDown={(event) => {
          const offsets: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
          };
          const offset = offsets[event.key];
          if (!offset) return;
          event.preventDefault();
          pan(camera.x + offset[0] * visibleWidth * .12, camera.y + offset[1] * visibleHeight * .12);
        }}>
        <button type="button" title="Zoom in" aria-label="Zoom in" aria-disabled={camera.zoom >= maxZoom}
          onClick={() => { if (camera.zoom < maxZoom) zoom(1.4); }}><Plus aria-hidden="true" /></button>
        <button type="button" title="Zoom out" aria-label="Zoom out" aria-disabled={camera.zoom <= minZoom}
          onClick={() => { if (camera.zoom > minZoom) zoom(1 / 1.4); }}><Minus aria-hidden="true" /></button>
        <button type="button" title="Reset map position and zoom" aria-label="Reset map position and zoom"
          onClick={() => setCamera({ ...defaultCamera, view })}><Maximize aria-hidden="true" /></button>
      </div>
    </>
  );
}
