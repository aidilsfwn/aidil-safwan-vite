export interface TravelPhoto {
  src: string;
  alt: string;
  caption?: string;
}

export interface TravelPlace {
  name: string;
  coordinates?: [longitude: number, latitude: number];
  area?: boolean;
  year?: number;
  note?: string;
  photo?: TravelPhoto;
}

export interface TravelCountry {
  code: string;
  name: string;
  status: "home" | "visited" | "transit";
  places: TravelPlace[];
}

export const countries: TravelCountry[] = [
  { code: "MYS", name: "Malaysia", status: "home", places: [] },
  { code: "AUT", name: "Austria", status: "visited", places: [
    { name: "Vienna", coordinates: [16.37, 48.21] },
    { name: "Salzburg", coordinates: [13.05, 47.81] },
    { name: "Hallstatt", coordinates: [13.65, 47.56] },
    { name: "Innsbruck", coordinates: [11.4, 47.27] },
  ] },
  { code: "FRA", name: "France", status: "visited", places: [{ name: "Paris", coordinates: [2.35, 48.86] }] },
  { code: "DEU", name: "Germany", status: "visited", places: [{ name: "Munich", coordinates: [11.58, 48.14] }] },
  { code: "IDN", name: "Indonesia", status: "visited", places: [
    { name: "Jakarta", coordinates: [106.85, -6.21] },
    { name: "Bandung", coordinates: [107.61, -6.92] },
    { name: "Bali", coordinates: [115.19, -8.41], area: true },
  ] },
  { code: "JPN", name: "Japan", status: "visited", places: [
    { name: "Tokyo", coordinates: [139.69, 35.68] },
    { name: "Osaka", coordinates: [135.5, 34.69] },
    { name: "Kyoto", coordinates: [135.77, 35.01] },
    { name: "Fuji", coordinates: [138.73, 35.36], area: true },
  ] },
  { code: "SAU", name: "Saudi Arabia", status: "visited", places: [
    { name: "Mecca", coordinates: [39.83, 21.42] },
    { name: "Medina", coordinates: [39.61, 24.47] },
  ] },
  { code: "SGP", name: "Singapore", status: "visited", places: [{ name: "Singapore", coordinates: [103.82, 1.35] }] },
  { code: "KOR", name: "South Korea", status: "visited", places: [{ name: "Seoul", coordinates: [126.98, 37.57] }] },
  { code: "THA", name: "Thailand", status: "visited", places: [
    { name: "Hat Yai", coordinates: [100.47, 7.01] },
    { name: "Dannok", coordinates: [100.42, 6.53] },
    { name: "Songkhla", coordinates: [100.6, 7.20] },
  ] },
  { code: "TUR", name: "Türkiye", status: "visited", places: [{ name: "Istanbul", coordinates: [28.98, 41.01] }] },
  { code: "GBR", name: "United Kingdom", status: "visited", places: [{ name: "London", coordinates: [-0.13, 51.51] }] },
  { code: "QAT", name: "Qatar", status: "transit", places: [{ name: "Doha", coordinates: [51.53, 25.29] }] },
  { code: "CHN", name: "China", status: "transit", places: [{ name: "Shanghai", coordinates: [121.47, 31.23] }] },
];

export interface TravelState extends TravelPlace {
  code: string;
  visited: boolean;
}

export const malaysiaStates: TravelState[] = [
  { code: "MY-01", name: "Johor", visited: true },
  { code: "MY-02", name: "Kedah", visited: true },
  { code: "MY-03", name: "Kelantan", visited: true },
  { code: "MY-04", name: "Melaka", visited: true },
  { code: "MY-05", name: "Negeri Sembilan", visited: true },
  { code: "MY-06", name: "Pahang", visited: true },
  { code: "MY-07", name: "Penang", visited: true },
  { code: "MY-08", name: "Perak", visited: true },
  { code: "MY-09", name: "Perlis", visited: true },
  { code: "MY-12", name: "Sabah", visited: true },
  { code: "MY-13", name: "Sarawak", visited: false },
  { code: "MY-10", name: "Selangor", visited: true },
  { code: "MY-11", name: "Terengganu", visited: true },
];

export const home = countries[0];
export const visitedCountries = countries.filter(({ status }) => status === "visited");
export const stopovers = countries.filter(({ status }) => status === "transit");
export const visitedStates = malaysiaStates.filter(({ visited }) => visited).length;

export const travelRegions = [
  { id: "europe", name: "Europe", codes: ["AUT", "FRA", "DEU", "GBR", "TUR"] },
  { id: "middle-east", name: "Middle East", codes: ["SAU", "QAT"] },
  { id: "east-asia", name: "East Asia", codes: ["JPN", "KOR", "CHN"] },
  { id: "southeast-asia", name: "Southeast Asia", codes: ["MYS", "IDN", "SGP", "THA"] },
];

export type TravelRegion = (typeof travelRegions)[number];
