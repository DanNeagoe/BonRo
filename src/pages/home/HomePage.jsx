import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleMap, LoadScriptNext, Marker } from "@react-google-maps/api";
import { AnimatePresence } from "framer-motion";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, onSnapshot } from "firebase/firestore";

import { auth, db } from "../../services/firebase";
import { listenToVotes } from "../../services/votesService";
import { saveVoteWithEmail } from "../../services/emailVoteService";
import { saveVoteAuthenticated } from "../../services/authedVoteService";
import { purgeLocationHistory } from "../../services/locationCleanupService";
import { generateHash } from "../../utils/generateHash";
import { ADMIN_EMAILS } from "../../constants/adminEmails";

import PlacePopup from "../../components/map/PlacePopup";
import HeatmapCanvasLayer from "../../components/map/HeatmapCanvasLayer";
import MapSearch from "../../components/map/MapSearch";
import Statistics from "../../components/statistics/Statistics";
import Predictions from "../../components/statistics/Predictions";
import LeaderboardCard from "../../components/statistics/LeaderboardCard";
import ReceiptProgress from "../../components/receipts/ReceiptProgress";
import ReceiptScanModal from "../../components/receipts/ReceiptScanModal";
import ProfileModal from "../../components/profile/ProfileModal";
import { IconChart, IconTarget, IconReceipt, IconGear, IconPin, IconThermometer, IconRotate } from "../../components/ui/Icons";

import "../../styles/App.css";

// ─── Constante ───────────────────────────────────────────────────────────────

const DEFAULT_CENTER = { lat: 45.95, lng: 24.95 }; // centrul aproximativ al României
const ROMANIA_BOUNDS = { north: 48.3, south: 43.6, east: 29.7, west: 20.2 };
const LIBRARIES      = ["places"];
const PLACE_CLEANUP_DELAY_MS = 120;

// Tipuri Google Places considerate comerciale (eligibile pentru raportare)
const COMMERCIAL_TYPES = [
  "restaurant", "bar", "cafe", "store", "food",
  "pharmacy", "shopping_mall", "supermarket", "clothing_store",
  "bakery", "meal_takeaway", "meal_delivery", "night_club",
  "liquor_store", "convenience_store", "department_store",
  "electronics_store", "furniture_store", "hardware_store",
  "home_goods_store", "jewelry_store", "shoe_store",
  "point_of_interest", "establishment",
];

// ─── Funcții utilitare ────────────────────────────────────────────────────────

function getMarkerColor(noCount) {
  if (noCount <= 15)   return "#fff59d";
  if (noCount <= 30)   return "#ffb74d";
  if (noCount <= 50)   return "#ef5350";
  return "#b71c1c";
}

function getCountyFromPlace(place) {
  const components = place.addressComponents || place.address_components;
  if (!components) return null;
  const county = components.find(
    (c) => Array.isArray(c.types) && c.types.includes("administrative_area_level_1")
  );
  return county?.longText || county?.long_name || county?.shortText || county?.short_name || null;
}

function isInRomania(place) {
  const components = place.addressComponents || place.address_components;
  if (!components) return false;
  const country = components.find(
    (c) => Array.isArray(c.types) && c.types.includes("country")
  );
  const code = country?.shortText || country?.short_name || "";
  return code.toUpperCase() === "RO";
}

function isClosedPermanently(place) {
  const closedStatus = window.google?.maps?.places?.BusinessStatus?.CLOSED_PERMANENTLY || "CLOSED_PERMANENTLY";
  return place?.businessStatus === closedStatus || place?.businessStatus === "CLOSED_PERMANENTLY";
}

function isRetiredPlaceError(err) {
  const text = [
    err?.code,
    err?.status,
    err?.name,
    err?.message,
  ].filter(Boolean).join(" ").toUpperCase();

  return text.includes("NOT_FOUND") || text.includes("NOT FOUND");
}

async function checkStoredPlace(locationId) {
  if (!locationId || !window.google?.maps?.places?.Place) {
    return { retired: false };
  }

  const place = new window.google.maps.places.Place({ id: locationId });

  try {
    await place.fetchFields({ fields: ["id", "businessStatus"] });
    const retired = isClosedPermanently(place);
    return { retired, reason: retired ? "closed_permanently" : "active" };
  } catch (err) {
    if (isRetiredPlaceError(err)) {
      return { retired: true, reason: "not_found" };
    }

    console.warn("Nu am putut verifica locația salvată:", locationId, err);
    return { retired: false, reason: "unknown_error" };
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("ro-RO", {
    style:                 "currency",
    currency:              "RON",
    minimumFractionDigits: 2,
  }).format(value || 0);
}

// ─── Modal generic ────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }) {
  return (
    <div className="stats-modal" onClick={onClose}>
      <div className="stats-modal__inner" onClick={(e) => e.stopPropagation()}>
        <div className="stats-modal__head">
          <div className="stats-modal__title">{title}</div>
          <button className="btn btn--ghost" onClick={onClose}>Închide</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── HomePage ─────────────────────────────────────────────────────────────────

export default function HomePage() {
  const navigate = useNavigate();

  // Auth
  const [user, setUser]         = useState(null);
  const [userData, setUserData] = useState(null);

  // Hartă & locație selectată
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [placeName, setPlaceName]         = useState("");
  const [placeAddress, setPlaceAddress]   = useState("");
  const [placeMeta, setPlaceMeta]         = useState(null);
  const [liveVotes, setLiveVotes]         = useState({ no: 0 });
  const [allLocations, setAllLocations]   = useState([]);
  const [geoErr, setGeoErr]               = useState("");
  const [placeErr, setPlaceErr]           = useState("");

  // Modals
  const [scanOpen, setScanOpen]               = useState(false);
  const [showStats, setShowStats]             = useState(false);
  const [showPredictions, setShowPredictions] = useState(false);
  const [showProfile, setShowProfile]         = useState(false);
  const [confirmLogout, setConfirmLogout]     = useState(false);

  // Heatmap
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [mapLoaded, setMapLoaded]     = useState(false);

  // Refs
  const placeIdRef         = useRef(null);
  const unsubscribeRef     = useRef(null);
  const mapRef             = useRef(null);
  const selectPlaceByIdRef = useRef(null);
  const cleanupStartedRef  = useRef(false);
  const allLocationsRef    = useRef([]);

  // ── Date utilizator din Firestore ──
  useEffect(() => {
    if (!user) { setUserData(null); return; }
    const ref = doc(db, "users", user.uid);
    return onSnapshot(ref, (snap) => {
      setUserData(snap.exists() ? snap.data() : null);
    });
  }, [user]);

  // ── Toate locațiile de pe hartă, în timp real ──
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "locations"),
      (snapshot) => {
      const locations = snapshot.docs.map((d) => {
        const data  = d.data();
        const no    = data.no || 0;
        const total = (data.yes || 0) + no;
        return {
          id: d.id,
          ...data,
          name:        data.name || "Fără nume",
          no,
          total,
          evasionRate: total > 0 ? no / total : 0,
        };
      });
      setAllLocations(locations);
      },
      (err) => {
        console.error("Nu am putut asculta locațiile în timp real:", err);
      },
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    allLocationsRef.current = allLocations;
  }, [allLocations]);

  // ── Auth listener ──
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      // Adminul vede aplicația ca vizitator anonim, nu ca utilizator
      if (u && ADMIN_EMAILS.includes(u.email)) {
       setUser(null);
        return;
     }
     setUser(u || null);
    });
  }, []);

  // ── Cleanup listener voturi la demontarea paginii ──
  useEffect(() => () => { if (unsubscribeRef.current) unsubscribeRef.current(); }, []);

  // ── Auto-clear eroare locație ──
  useEffect(() => {
    if (!placeErr) return;
    const t = setTimeout(() => setPlaceErr(""), 4000);
    return () => clearTimeout(t);
  }, [placeErr]);

  useEffect(() => {
    if (!mapLoaded || cleanupStartedRef.current || allLocationsRef.current.length === 0) return;
    if (!window.google?.maps?.places?.Place) return;

    cleanupStartedRef.current = true;

    (async () => {
      const locationsToCheck = [...allLocationsRef.current];

      for (const loc of locationsToCheck) {
        const locationId = loc?.id;
        if (!locationId) continue;

        const result = await checkStoredPlace(locationId);
        if (!result.retired) {
          await wait(PLACE_CLEANUP_DELAY_MS);
          continue;
        }

        setAllLocations((prev) => prev.filter((item) => item.id !== locationId));

        if (placeIdRef.current === locationId) {
          setSelectedPlace(null);
          setPlaceName("");
          setPlaceAddress("");
          setPlaceMeta(null);
          setLiveVotes({ no: 0 });
          placeIdRef.current = null;
          if (unsubscribeRef.current) unsubscribeRef.current();
        }

        try {
          await purgeLocationHistory(locationId);
          console.info("Locație închisă/dispărută curățată:", locationId, result.reason);
        } catch (err) {
          console.warn("Nu am putut șterge istoricul locației închise:", locationId, err);
        }

        await wait(PLACE_CLEANUP_DELAY_MS);
      }
    })();
  }, [mapLoaded, allLocations.length]);


  // ── Date pentru heatmap (puncte ponderate) ──
  const heatmapData = useMemo(() => {
    return allLocations
      .filter((loc) => loc.no > 0 && loc.lat != null && loc.lng != null)
      .map((loc) => ({ lat: loc.lat, lng: loc.lng, weight: loc.no }));
  }, [allLocations]);

  // ── Totaluri pentru butonul Statistici ──
  const totals = useMemo(() => {
    const no    = allLocations.reduce((sum, loc) => sum + (loc.no  || 0), 0);
    const yes   = allLocations.reduce((sum, loc) => sum + (loc.yes || 0), 0);
    return { locations: allLocations.length, no, total: no + yes };
  }, [allLocations]);

  // ── Date utilizator ──
  const receiptsCount = userData?.receiptsCount      ?? 0;
  const totalSpent    = userData?.totalSpent          ?? 0;
  const totalVat      = userData?.totalVatContributed ?? 0;
  const displayName   = userData?.username || userData?.name || user?.displayName || user?.email || "Utilizator";

  // ── Selecție locație ──
  const clearSelection = () => {
    setSelectedPlace(null);
    setPlaceName("");
    setPlaceAddress("");
    setPlaceMeta(null);
    setLiveVotes({ no: 0 });
    placeIdRef.current = null;
    if (unsubscribeRef.current) unsubscribeRef.current();
  };

  const removeRetiredLocation = async (locationId) => {
    setAllLocations((prev) => prev.filter((loc) => loc.id !== locationId));

    try {
      await purgeLocationHistory(locationId);
    } catch (err) {
      console.warn("Nu am putut șterge istoricul locației închise:", locationId, err);
    }
  };

  const selectPlaceById = async (placeId) => {
    try {
      const place = new window.google.maps.places.Place({ id: placeId });
      await place.fetchFields({
        fields: ["id", "location", "displayName", "formattedAddress", "types", "addressComponents", "businessStatus"],
      });

      if (isClosedPermanently(place)) {
        clearSelection();
        await removeRetiredLocation(placeId);
        setPlaceErr("⚠️ Locația selectată pare închisă permanent. Istoricul vechi a fost eliminat.");
        return;
      }

      // Acceptăm și locațiile fără tip recunoscut; respingem doar pe cele clar necomerciale
      const isCommercial = !place.types?.length || place.types.some((t) => COMMERCIAL_TYPES.includes(t));
      if (!isCommercial) {
        return clearSelection();
      }

      // Raportările sunt permise doar pentru locații din România
      if (!isInRomania(place)) {
        clearSelection();
        setPlaceErr("⚠️ Raportările sunt disponibile doar pentru locații din România.");
        return;
      }

      const coords = {
        lat: typeof place.location.lat === "function" ? place.location.lat() : place.location.lat,
        lng: typeof place.location.lng === "function" ? place.location.lng() : place.location.lng,
      };

      const name   = typeof place.displayName === "string" ? place.displayName : place.displayName?.text;
      const county = getCountyFromPlace(place);

      placeIdRef.current = placeId;
      setSelectedPlace(coords);
      setPlaceName(name || "");
      setPlaceAddress(place.formattedAddress || "");
      setPlaceMeta({ name, address: place.formattedAddress, county, types: place.types || [] });

      if (mapRef.current) {
        mapRef.current.panTo(coords);
        mapRef.current.setZoom(16);
      }

      if (unsubscribeRef.current) unsubscribeRef.current();
      unsubscribeRef.current = listenToVotes(placeId, setLiveVotes);

    } catch (err) {
      console.error("selectPlaceById error:", err);
      clearSelection();
    }
  };

  // ── Handlers ──
  const handleMapLoad = (map) => {
    mapRef.current = map;
    setMapLoaded(true);
    map.fitBounds(ROMANIA_BOUNDS); // la deschidere se vede toată România
    map.addListener("click", (event) => {
      if (!event.placeId) return clearSelection();
      event.stop();
      selectPlaceById(event.placeId);
    });
  };


  const doLogout = async () => {
    setConfirmLogout(false);
    await signOut(auth);
    navigate("/");
  };

  const requestLogout = () => setConfirmLogout(true);

  // Salvează o raportare pentru utilizatorul autentificat curent
  const handleReportAuth = async () => {
    if (!user?.uid) return;
    await saveVoteAuthenticated({
      locationId: placeIdRef.current,
      coords:     selectedPlace,
      uid:        user.uid,
      placeMeta,
    });
    clearSelection();
  };

  const handleReportEmail = async (email, locationId, coords) => {
    const emailHash = await generateHash(email);
    await saveVoteWithEmail(locationId, coords, email, emailHash, placeMeta);
  };

  const goToMyLocation = () => {
    setGeoErr("");
    if (!navigator.geolocation) {
      setGeoErr("Browserul nu suportă Geolocation.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (mapRef.current) {
          mapRef.current.panTo(coords);
          mapRef.current.setZoom(16);
        }
      },
      () => setGeoErr("Nu pot accesa locația. Verifică permisiunile (HTTPS pe telefon)."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Menținem ref-ul sincronizat, ca handler-ul de autocomplete să folosească mereu ultima versiune
  selectPlaceByIdRef.current = selectPlaceById;

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <LoadScriptNext googleMapsApiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY} libraries={LIBRARIES}>
      <div className="app-shell">
        <div className="layout">

          {/* ── HARTĂ ── */}
          <section className="map-area">
            <div className="map-card map-card--full">

              <div className="map-search-overlay">
                <div className="map-search">
                  <MapSearch
                    mapLoaded={mapLoaded}
                    onSelect={(placeId) => selectPlaceByIdRef.current?.(placeId)}
                  />
                  <button
                    className="map-search__btn"
                    onClick={() => { mapRef.current?.fitBounds(ROMANIA_BOUNDS); clearSelection(); }}
                    title="Resetează"
                  >
                    <IconRotate size={16} />
                  </button>
                </div>
              </div>

              <button className="map-fab map-fab--loc" onClick={goToMyLocation} aria-label="Locația mea">
                <IconPin size={20} />
              </button>

              <button
                className={`map-fab map-fab--heatmap ${showHeatmap ? "map-fab--heatmap-active" : ""}`}
                onClick={() => setShowHeatmap((v) => !v)}
                aria-label="Toggle heatmap"
                title={showHeatmap ? "Ascunde heatmap" : "Afișează heatmap densitate raportări"}
              >
                <IconThermometer size={20} />
              </button>

              {geoErr   && <div className="map-toast">{geoErr}</div>}
              {placeErr && <div className="map-toast map-toast--ro">{placeErr}</div>}

              <GoogleMap
                mapContainerStyle={{ width: "100%", height: "100%" }}
                center={DEFAULT_CENTER}
                zoom={7}
                onLoad={handleMapLoad}
                clickableIcons={true}
                options={{
                  fullscreenControl: false,
                  mapTypeControl:    true,
                  streetViewControl: false,
                  cameraControl:     false, // butonul cu săgeți de pan/rotire (dreapta-jos)
                  rotateControl:     false,
                  panControl:        false,
                }}
              >
                {allLocations.map((loc) => (
                  <Marker
                    key={loc.id}
                    position={{ lat: loc.lat, lng: loc.lng }}
                    clickable={false}
                    label={{ text: `${loc.no} lipsă bon`, fontSize: "12px", fontWeight: "700", color: "#1f2937" }}
                    icon={{
                      path:         window.google.maps.SymbolPath.CIRCLE,
                      scale:        12,
                      fillColor:    getMarkerColor(loc.no),
                      fillOpacity:  1,
                      strokeColor:  "#111827",
                      strokeWeight: 1,
                    }}
                  />
                ))}

                {showHeatmap && mapLoaded && heatmapData.length > 0 && (
                  <HeatmapCanvasLayer
                    map={mapRef.current}
                    data={heatmapData}
                    radius={45}
                    opacity={0.75}
                  />
                )}
              </GoogleMap>

              {/* PlacePopup randat în afara GoogleMap, în interiorul .map-card (position: relative) */}
              <AnimatePresence>
                {selectedPlace && (
                  <PlacePopup
                    name={placeName}
                    address={placeAddress}
                    votes={liveVotes}
                    locationId={placeIdRef.current}
                    coords={selectedPlace}
                    onClose={clearSelection}
                    user={user}
                    placeMeta={placeMeta}
                    onReportNoBonAuth={handleReportAuth}
                    onVoteSaved={handleReportEmail}
                  />
                )}
              </AnimatePresence>

            </div>
          </section>

          {/* ── SIDEBAR ── */}
          <aside className="sidebar">

            <div className="card auth-card">
              <div className="auth-card__text">
                <div className="auth-card__title">
                  {user ? `Salut, ${displayName}` : "Bine ai venit"}
                </div>
                <div className="auth-card__sub">
                  {user ? "Cont conectat" : "Autentifică-te ca să scanezi bonuri și să intri în clasament."}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                {user && (
                  <button
                    className="btn btn--ghost btn--icon"
                    onClick={() => setShowProfile(true)}
                    title="Setări cont"
                  >
                    <IconGear size={16} />
                  </button>
                )}
                <button className="btn btn--primary" onClick={user ? requestLogout : () => navigate("/login")}>
                  {user ? "Logout" : "Login"}
                </button>
              </div>
            </div>

            <button className="card card--predictcta" onClick={() => setShowPredictions(true)} type="button">
              <div className="card__title"><IconTarget size={17} className="card__icon" />Predictor Risc</div>
              <div className="card__text">Află riscul relativ de a nu primi bon, în funcție de oraș și activitate.</div>
              <div className="card__hint">Deschide Predictor →</div>
            </button>

            <button className="card card--statscta" onClick={() => setShowStats(true)} type="button">
              <div className="card__title card__title--split">
                <span className="card__title-main"><IconChart size={17} className="card__icon" />Statistici</span>
                <span className="stats-cta__counts">
                  <b>{totals.locations.toLocaleString()}</b> locații {" • "} <b>{totals.total.toLocaleString()}</b> voturi
                </span>
              </div>
              <div className="card__text">Vezi distribuții pe județe / tipuri / urban-rural.</div>
              <div className="card__hint">Deschide →</div>
            </button>

            {user && <LeaderboardCard uid={user.uid} />}

            {user && (
              <div className="card" style={{ display: "grid", gap: 12 }}>
                <div onClick={() => setScanOpen(true)} style={{ cursor: "pointer" }}>
                  <div className="card__title"><IconReceipt size={17} className="card__icon" />Scanează bonuri</div>
                  <div className="card__text">Ai scanat <b>{receiptsCount}</b> bonuri.</div>
                  <ReceiptProgress count={receiptsCount} username={displayName} />
                </div>

                <div className="civic">
                  <div className="civic__label">Impactul tău civic</div>
                  <div className="civic__grid">
                    <div>
                      <div className="civic__metric-label">Total scanat</div>
                      <div className="civic__metric-value">{formatCurrency(totalSpent)}</div>
                    </div>
                    <div>
                      <div className="civic__metric-label">TVA la stat (21%)</div>
                      <div className="civic__metric-value civic__metric-value--vat">{formatCurrency(totalVat)}</div>
                    </div>
                  </div>
                </div>

                <button className="btn btn--primary btn--wide" onClick={() => setScanOpen(true)}>
                  Scanează acum →
                </button>
              </div>
            )}
          </aside>
        </div>

        {user && (
          <ReceiptScanModal
            open={scanOpen}
            onClose={() => setScanOpen(false)}
            uid={user.uid}
            displayName={displayName}
          />
        )}

        {showStats && (
          <Modal title={<><IconChart size={18} />Statistici</>} onClose={() => setShowStats(false)}>
            <Statistics />
          </Modal>
        )}

        {showPredictions && (
          <Modal title={<><IconTarget size={18} />Predictor Risc Fiscal</>} onClose={() => setShowPredictions(false)}>
            <Predictions locations={allLocations} />
          </Modal>
        )}

        {showProfile && user && (
          <ProfileModal
            user={user}
            userData={userData}
            onClose={() => setShowProfile(false)}
            onLogout={doLogout}
          />
        )}

        {confirmLogout && (
          <div className="confirm-overlay" onClick={() => setConfirmLogout(false)}>
            <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="confirm-card__title">Ieșire din cont</div>
              <div className="confirm-card__text">
                Sigur vrei să te deconectezi? Va trebui să te autentifici din nou ca să scanezi bonuri și să raportezi.
              </div>
              <div className="confirm-card__actions">
                <button className="btn btn--ghost" onClick={() => setConfirmLogout(false)}>Anulează</button>
                <button className="btn btn--primary" onClick={doLogout}>Deconectează-mă</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LoadScriptNext>
  );
}
