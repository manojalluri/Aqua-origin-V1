import { createContext, useContext } from "react";

export type Route = { name: string; params?: any };
export type App = {
  go: (name: string, params?: any) => void;
  back: () => void;
  t: (english: string) => string;
  lang: string;
  setLang: (code: string) => void;
  signOut: () => void;
};
export const AppContext = createContext<App>(null as unknown as App);
export const useApp = () => useContext(AppContext);
