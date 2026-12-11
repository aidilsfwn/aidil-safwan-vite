import { ArrowUpRight, ChevronRight, Globe2, MapPin, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { home, malaysiaStates, stopovers, travelRegions, visitedCountries, visitedStates, type TravelCountry, type TravelPhoto, type TravelPlace, type TravelRegion } from "../travel/data";
import type { TravelProjection } from "../travel/GlobeMap";
import "../travel/travel.css";

const GlobeMap = lazy(() => import("../travel/GlobeMap").catch(() => ({
  default: function GlobeUnavailable({ onUnavailable }: { onUnavailable: () => void }) {
    useEffect(onUnavailable, [onUnavailable]);
    return <></>;
  },
})));

const TravelMap = lazy(() => import("../travel/TravelMap").catch(() => ({
  default: () => <p className="travel-map-message" role="status">Map unavailable. You can still browse every place in the list.</p>,
})));

function PlacePhoto({ photo, name }: { photo: TravelPhoto; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const source = `${import.meta.env.BASE_URL}${photo.src}`;

  return (
    <>
      <figure className="travel-photo">
        <button type="button" aria-label={`Enlarge photo of ${name}`} onClick={() => dialog.current?.showModal()}>
          <img src={source} alt={photo.alt} loading="lazy" />
          <ArrowUpRight aria-hidden="true" />
        </button>
        {photo.caption && <figcaption>{photo.caption}</figcaption>}
      </figure>
      <dialog ref={dialog} className="travel-photo-dialog" aria-label={`Photo of ${name}`}>
        <button type="button" className="travel-photo-dialog__close" aria-label="Close photo" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
        <figure>
          <img src={source} alt={photo.alt} loading="lazy" />
          {photo.caption && <figcaption>{photo.caption}</figcaption>}
        </figure>
      </dialog>
    </>
  );
}

function PlaceDetails({ place, country }: { place: TravelPlace; country: TravelCountry }) {
  const status = country.status === "transit" ? "Transit only"
    : "visited" in place && !place.visited ? "Still to visit"
    : place.area ? "Visited area" : "Visited";
  return (
    <div className="travel-place-details">
      <div aria-live="polite">
        <div className="travel-place-details__heading">
          <h3>{place.name}</h3>
          <span className="travel-status">{status}{place.year ? ` · ${place.year}` : ""}</span>
        </div>
        {place.note && <p className="travel-place-details__note">{place.note}</p>}
      </div>
      {place.photo && <PlacePhoto key={place.name} photo={place.photo} name={place.name} />}
    </div>
  );
}

export function Travel() {
  const [country, setCountry] = useState<TravelCountry>();
  const [region, setRegion] = useState<TravelRegion>();
  const [placeName, setPlaceName] = useState<string>();
  const [showStopovers, setShowStopovers] = useState(false);
  const [mapReady, setMapReady] = useState(window.location.hash === "#travel");
  const board = useRef<HTMLDivElement>(null);
  const destinations = useRef<HTMLDialogElement>(null);
  const [projection, setProjection] = useState<TravelProjection>("globe");
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const isHome = country?.status === "home";
  const places = isHome ? malaysiaStates : country?.places ?? [];
  const place = places.find(({ name }) => name === placeName);
  const regionalCountries = visitedCountries.filter(({ code }) => !region || region.codes.includes(code));
  const regionalStopovers = stopovers.filter(({ code }) => !region || region.codes.includes(code));
  const regionHasHome = region?.codes.includes(home.code);
  const browseLabel = isHome ? "Browse states" : country ? "Browse places" : "Browse destinations";

  useEffect(() => {
    const element = board.current;
    if (mapReady || !element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setMapReady(true);
    }, { root: document.getElementById("scroll-container"), rootMargin: "200px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [mapReady]);

  function selectCountry(next: TravelCountry, name?: string) {
    setCountry(next);
    setPlaceName(name ?? (next.places.length === 1 ? next.places[0].name : undefined));
  }

  function chooseCountry(next: TravelCountry) {
    destinations.current?.close();
    selectCountry(next);
  }

  function selectOverview(nextRegion?: TravelRegion) {
    setRegion(nextRegion);
    setCountry(undefined);
    setPlaceName(undefined);
  }

  return (
    <div className="travel">
      <header className="travel-heading">
        <h2>Places I’ve been.</h2>
        <dl className="travel-stats">
          <div><dt>Malaysian states</dt><dd>{visitedStates}<span>/{malaysiaStates.length}</span></dd></div>
          <div><dt>Countries abroad</dt><dd>{visitedCountries.length}</dd></div>
          <div><dt>Airport stopovers</dt><dd>{stopovers.length}</dd></div>
        </dl>
      </header>
      <div className="travel-board" ref={board}>
        <div className={`travel-stage${mapUnavailable ? " travel-stage--fallback" : ""}`}>
          <div className="travel-stage__map">
            {mapReady && <Suspense fallback={<p className="travel-globe__loading" role="status">Loading map…</p>}>
              {mapUnavailable ? (
                <TravelMap country={country} region={region} selectedPlace={placeName} showStopovers={showStopovers}
                  selectCountry={selectCountry} selectPlace={setPlaceName} />
              ) : (
                <GlobeMap country={country} region={region} selectedPlace={placeName} showStopovers={showStopovers}
                  projection={projection} selectCountry={selectCountry} selectPlace={setPlaceName}
                  onUnavailable={() => setMapUnavailable(true)} />
              )}
            </Suspense>}
          </div>
          <div className="travel-stage__toolbar">
            {!mapUnavailable && <div className="travel-projection" role="group" aria-label="Map projection">
              <button type="button" aria-pressed={projection === "globe"} onClick={() => setProjection("globe")}>Globe</button>
              <button type="button" aria-pressed={projection === "mercator"} onClick={() => setProjection("mercator")}>Flat map</button>
            </div>}
            {!country && regionalStopovers.length > 0 && <label className="travel-stopovers">
              <input type="checkbox" checked={showStopovers} onChange={(event) => setShowStopovers(event.target.checked)} /> Show stopovers
            </label>}
          </div>
          <div className="travel-card">
            <div aria-live="polite">
              {(!country && !region || isHome) && <span className="travel-home-label"><MapPin aria-hidden="true" /> {place && isHome ? home.name : "Home"}</span>}
              {place ? !isHome && country && country.name !== place.name && <span className="travel-home-label">{country.name}</span>
                : <h3>{country?.name ?? region?.name ?? home.name}</h3>}
              {(!country && !region || isHome && !place) && <p className="travel-panel__intro">
                {isHome ? `${visitedStates} of ${malaysiaStates.length} states visited. ` : ""}Sarawak is the one state I haven’t reached yet.
              </p>}
            </div>
            {place && country && <PlaceDetails place={place} country={country} />}
            <div className="travel-card__actions">
              {!country && !region && <button type="button" className="travel-home-action" onClick={() => selectCountry(home)}>
                Explore Malaysia <ArrowUpRight aria-hidden="true" />
              </button>}
              <button type="button" className="travel-browse" onClick={() => destinations.current?.showModal()}>{browseLabel}</button>
            </div>
          </div>
        </div>
        <div className="travel-footer">
          <div className="travel-views" role="group" aria-label="Map views">
            <button type="button" aria-pressed={!country && !region} onClick={() => selectOverview()}><Globe2 aria-hidden="true" /> World</button>
            <button type="button" aria-pressed={isHome === true} onClick={() => selectCountry(home)}><MapPin aria-hidden="true" /> Malaysia</button>
            {travelRegions.map((item) => (
              <button key={item.id} type="button" aria-pressed={!isHome && region === item} onClick={() => selectOverview(item)}>{item.name}</button>
            ))}
          </div>
          <span className="travel-highlight-key"><i aria-hidden="true" />{isHome ? "Visited states" : "Visited countries"}</span>
        </div>
        <dialog ref={destinations} className="travel-destinations" aria-labelledby="travel-destinations-title">
          <header>
            <h3 id="travel-destinations-title">{country?.name ?? region?.name ?? "Destinations"}</h3>
            <button type="button" aria-label="Close destinations" onClick={() => destinations.current?.close()}><X aria-hidden="true" /></button>
          </header>
          {country ? (
            <ul className="travel-rows" aria-label={isHome ? "States of Malaysia" : `Places in ${country.name}`}>
              {places.map((item) => (
                <li key={item.name}>
                  <button type="button" aria-pressed={item === place} onClick={() => {
                    destinations.current?.close();
                    setPlaceName(item.name);
                  }}>
                    {item.name}
                    {"visited" in item && !item.visited ? <small>Still to visit</small> : <ChevronRight aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <ul className="travel-rows" aria-label="Countries visited abroad">
                {(!region || regionHasHome) && <li><button type="button" onClick={() => chooseCountry(home)}>Malaysia<small>Home</small></button></li>}
                {regionalCountries.map((item) => <li key={item.code}><button type="button" onClick={() => chooseCountry(item)}>{item.name}<ChevronRight aria-hidden="true" /></button></li>)}
              </ul>
              {regionalStopovers.length > 0 && <>
                <h4 className="travel-list-heading">Stopovers</h4>
                <ul className="travel-rows" aria-label="Airport stopovers">
                  {regionalStopovers.map((item) => <li key={item.code}><button type="button" onClick={() => chooseCountry(item)}><span>{item.places[0].name}</span><span className="travel-status">Transit</span></button></li>)}
                </ul>
              </>}
            </>
          )}
        </dialog>
      </div>
    </div>
  );
}
