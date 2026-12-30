import { createContext, useContext, type ReactNode } from "react";
import type { City } from "@/lib/city-model";

const CityContext = createContext<City | null>(null);

export function CityProvider({ city, children }: { city: City; children: ReactNode }) {
  return <CityContext value={city}>{children}</CityContext>;
}

/** The city whose route is on screen. */
export function useCity(): City {
  const city = useContext(CityContext);
  if (!city) throw new Error("useCity needs a CityProvider above it");
  return city;
}
