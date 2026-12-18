import { createContext } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = Exclude<ThemePreference, "system">;

/** Opções de tema compartilhadas entre o submenu "Tema" do menu da conta. */
export const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  iconClass: string;
}[] = [
  { value: "system", label: "Automático", description: "Segue o tema do seu dispositivo", iconClass: "fi fi-rr-exchange" },
  { value: "light", label: "Claro", description: "Fundo claro e alto contraste", iconClass: "fi fi-rr-eye" },
  { value: "dark", label: "Escuro", description: "Confortável em ambientes com pouca luz", iconClass: "fi fi-rr-eye-crossed" },
];

interface ThemeContextValue {
  preference: ThemePreference;
  theme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
