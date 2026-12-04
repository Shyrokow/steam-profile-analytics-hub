import { safeFetchJson } from "../lib/httpClient.js";

export interface SteamSpyAppRaw {
  appid?: number;
  name?: string;
  developer?: string;
  genre?: string;
  tags?: Record<string, number> | unknown[];
  average_forever?: number;
  median_forever?: number;
  owners?: string;
  positive?: number;
  negative?: number;
}

export async function fetchSteamSpyApp(appid: number): Promise<SteamSpyAppRaw | null> {
  const url = `https://steamspy.com/api.php?request=appdetails&appid=${appid}`;
  const { data } = await safeFetchJson<SteamSpyAppRaw>(url, { timeoutMs: 6000 });
  return data;
}

export async function fetchSteamSpyTag(
  tag: string,
): Promise<Record<string, SteamSpyAppRaw> | null> {
  const url = `https://steamspy.com/api.php?request=tag&tag=${encodeURIComponent(tag)}`;
  const { data } = await safeFetchJson<Record<string, SteamSpyAppRaw>>(url, {
    timeoutMs: 7500,
  });
  return data;
}
