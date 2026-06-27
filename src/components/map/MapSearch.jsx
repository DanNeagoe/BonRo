import { useEffect, useRef, useState } from "react";

const DEBOUNCE_MS = 250;

export default function MapSearch({ onSelect, mapLoaded, placeholder, placeholderMobile }) {
  const [query, setQuery]             = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen]               = useState(false);
  const [isMobile, setIsMobile]       = useState(false);

  const sessionTokenRef = useRef(null);
  const debounceRef     = useRef(null);
  const containerRef    = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const effectivePlaceholder = isMobile
    ? (placeholderMobile ?? "")
    : (placeholder || "Caută un loc în România…");

  useEffect(() => {
    if (!mapLoaded || !window.google?.maps?.places) return;
    if (!query.trim()) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current =
            new window.google.maps.places.AutocompleteSessionToken();
        }
        const { suggestions: results } =
          await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input:               query,
            includedRegionCodes: ["ro"],
            language:            "ro",
            region:              "ro",
            sessionToken:        sessionTokenRef.current,
          });
        setSuggestions(results || []);
        setOpen(true);
      } catch (err) {
        console.error("Autocomplete error:", err);
        setSuggestions([]);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, mapLoaded]);

  const handleSelect = (suggestion) => {
    const pred    = suggestion.placePrediction;
    const placeId = pred?.placeId;
    if (placeId) onSelect(placeId);
    sessionTokenRef.current = null;
    setQuery("");
    setSuggestions([]);
    setOpen(false);
  };

  const clearText = () => {
    setQuery("");
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="map-search__autocomplete" ref={containerRef}>
      <div className="map-search__input-wrap">
        <svg
          className="map-search__icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          className="map-search__input"
          type="text"
          value={query}
          placeholder={effectivePlaceholder}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button
            type="button"
            className="map-search__clear"
            onClick={clearText}
            aria-label="Șterge text"
            title="Șterge text"
          >
            ✕
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul className="map-search__suggestions" role="listbox">
          {suggestions.map((s, idx) => {
            const pred = s.placePrediction;
            if (!pred?.placeId) return null;
            const main = pred.mainText?.toString() || pred.text?.toString() || "";
            const sub  = pred.secondaryText?.toString() || "";
            return (
              <li key={pred.placeId || idx}>
                <button
                  type="button"
                  className="map-search__suggestion"
                  onClick={() => handleSelect(s)}
                >
                  <span className="map-search__suggestion-main">{main}</span>
                  {sub && (
                    <span className="map-search__suggestion-sub">{sub}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
