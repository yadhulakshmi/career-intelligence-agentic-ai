import { createContext, useContext } from "react";
export type Skill = {
  source?: string | null;
  key?: string;
  name: string;
  category: string;
  level: string;
  months: number | null;
};
export type Profile = {
  name: string;
  location: string;
  status: string;
  role: string;
  level: string;
  years: number | null;
  qualification: string;
  field: string;
  institution: string;
  graduation: number | null;
  certifications: string;
  skills: Skill[];
  target: string;
  industry: string;
  interests: string;
  objective: string;
  arrangement: string;
  hours: number | null;
  format: string;
  timeline: string;
  priorities: string;
  budget: string;
  step: number;
  complete: boolean;
};
export type Theme = "light" | "dark" | "system";
export type Account = {
  email: string;
  profile: Profile;
  preferences: { theme: Theme };
  csrf: string;
  expires: number;
};
export type Session = {
  user: Account;
  save: (path: string, data: unknown, silent?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  password: (data: unknown) => Promise<void>;
  notify: (text: string) => void;
};
export const Context = createContext<Session | null>(null);
export function useAccount() {
  const ctx = useContext(Context);
  if (!ctx) throw Error("Missing account");
  return ctx;
}
