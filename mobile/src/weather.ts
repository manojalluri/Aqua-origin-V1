// Live forecast from Open-Meteo for the farming towns in the design.
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const PLACES = { Penumantra: [16.55, 81.62], Bhimavaram: [16.54, 81.52], Nellore: [14.44, 79.99], Kakinada: [16.99, 82.25] } as const;
export type Place = keyof typeof PLACES;
export const sky = (code: number) => (code === 0 ? "Sunny" : code < 3 ? "Partly cloudy" : code === 3 ? "Cloudy" : code < 50 ? "Fog" : code < 70 ? "Rain" : code < 80 ? "Snow" : code < 95 ? "Showers" : "Thunderstorm");

export function useWeather() {
  const [place, setPlaceState] = useState<Place>("Penumantra");
  const [data, setData] = useState<any>();
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => { AsyncStorage.getItem("ao_place").then((p) => { if (p && p in PLACES) setPlaceState(p as Place); }).catch(() => {}); }, []);
  useEffect(() => {
    let live = true;
    setData(undefined); setError("");
    const [lat, lon] = PLACES[place];
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FKolkata&forecast_days=5`
      + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code"
      + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max"
      + "&hourly=temperature_2m,precipitation_probability")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => live && setData(d))
      .catch(() => live && setError("The forecast could not be loaded."));
    return () => { live = false; };
  }, [place, tick]);
  const setPlace = useCallback((p: Place) => { setPlaceState(p); AsyncStorage.setItem("ao_place", p).catch(() => {}); }, []);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return { place, setPlace, data, error, reload };
}
