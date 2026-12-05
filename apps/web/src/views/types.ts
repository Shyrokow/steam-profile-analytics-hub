import type { RegionConfig } from "@steam-hub/shared";
import type { AppState, ThemeMode } from "../store/appStore.js";

export type TabId =
  | "infographic"
  | "compare"
  | "periodic"
  | "tierlist"
  | "quiz"
  | "calendar"
  | "global"
  | "inventory"
  | "recommend";

export interface ViewModule {
  mount: (root: HTMLElement, state: AppState) => void;
  onDataUpdate?: (state: AppState) => void;
  onRegionChange?: (region: RegionConfig, state: AppState) => void;
  onThemeChange?: (theme: ThemeMode) => void;
  unmount?: () => void;
}
