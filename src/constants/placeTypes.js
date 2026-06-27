// Denumiri prietenoase în română pentru tipurile Google Places

export const PLACE_TYPE_LABELS = {
  // Mâncare & băutură
  restaurant:        "Restaurant",
  bar:               "Bar",
  cafe:              "Cafenea",
  coffee_shop:       "Cafenea",
  bakery:            "Brutărie",
  meal_takeaway:     "Mâncare la pachet",
  meal_delivery:     "Livrare mâncare",
  night_club:        "Club de noapte",
  food:              "Mâncare",

  // Magazine
  store:             "Magazin",
  supermarket:       "Supermarket",
  convenience_store: "Magazin de cartier",
  shopping_mall:     "Mall",
  department_store:  "Magazin universal",
  grocery_store:     "Băcănie",
  liquor_store:      "Magazin băuturi",
  clothing_store:    "Magazin haine",
  shoe_store:        "Magazin încălțăminte",
  jewelry_store:     "Bijuterii",
  electronics_store: "Magazin electronice",
  furniture_store:   "Magazin mobilă",
  hardware_store:    "Magazin bricolaj",
  home_goods_store:  "Magazin articole casă",
  book_store:        "Librărie",
  bicycle_store:     "Magazin biciclete",
  pet_store:         "Magazin animale",
  florist:           "Florărie",

  // Sănătate
  pharmacy:          "Farmacie",
  hospital:          "Spital",
  doctor:            "Cabinet medical",
  dentist:           "Cabinet stomatologic",
  veterinary_care:   "Cabinet veterinar",
  physiotherapist:   "Fizioterapie",

  // Auto & transport
  gas_station:       "Stație carburant",
  car_repair:        "Service auto",
  car_wash:          "Spălătorie auto",
  car_dealer:        "Dealer auto",
  car_rental:        "Închirieri mașini",
  parking:           "Parcare",

  // Servicii financiare & profesionale
  bank:              "Bancă",
  atm:               "Bancomat",
  insurance_agency:  "Asigurări",
  accounting:        "Contabilitate",
  lawyer:            "Avocat",
  real_estate_agency:"Agenție imobiliară",
  travel_agency:     "Agenție turism",
  post_office:       "Poștă",

  // Sport & frumusețe
  gym:               "Sală de sport",
  hair_care:         "Coafor / Frizerie",
  beauty_salon:      "Salon înfrumusețare",
  spa:               "Spa",

  // Cazare & atracții
  lodging:           "Cazare",
  hotel:             "Hotel",
  tourist_attraction:"Atracție turistică",
  museum:            "Muzeu",
  movie_theater:     "Cinema",
  amusement_park:    "Parc distracții",
  bowling_alley:     "Bowling",
  casino:            "Cazinou",
  stadium:           "Stadion",
  library:           "Bibliotecă",
  school:            "Școală",
  university:        "Universitate",
};

// Tipuri generice — nu au sens pentru un dropdown de utilizator
export const GENERIC_PLACE_TYPES = new Set([
  "point_of_interest",
  "establishment",
  "place_of_worship",
  "premise",
  "subpremise",
  "route",
  "political",
  "natural_feature",
  "geocode",
  "street_address",
  "street_number",
  "locality",
  "administrative_area_level_1",
  "administrative_area_level_2",
  "administrative_area_level_3",
  "country",
  "postal_code",
  "neighborhood",
]);

// Întoarce denumirea în română; fallback: transformă snake_case în Title Case
export function prettifyPlaceType(type) {
  if (!type) return "";
  if (PLACE_TYPE_LABELS[type]) return PLACE_TYPE_LABELS[type];
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
