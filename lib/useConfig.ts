"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_CONFIG, configSchema, type Config } from "./catalog";

const EVENT = "sill:config";
const KEYS = ["seats", "chaise", "cloth", "legs", "arms", "scatter"] as const;

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Reads a build from a query string. Any field that fails validation falls back to the default, one field at a time. */
export function parseConfig(search: string): Config {
  const params = new URLSearchParams(search);
  const config: Record<string, unknown> = { ...DEFAULT_CONFIG };
  for (const key of KEYS) {
    const raw = params.get(key);
    if (raw === null) continue;
    const candidate = { ...config, [key]: key === "seats" ? Number(raw) : raw };
    if (configSchema.safeParse(candidate).success) config[key] = candidate[key];
  }
  return configSchema.parse(config);
}

export function configQuery(config: Config) {
  const params = new URLSearchParams();
  for (const key of KEYS) {
    if (config[key] !== DEFAULT_CONFIG[key]) params.set(key, String(config[key]));
  }
  return params.toString();
}

/** The build lives in the query string, so every configuration is a link a shopper or a sales agent can send. */
export function useConfig(): [Config, (patch: Partial<Config>) => void] {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const config = useMemo(() => parseConfig(search), [search]);

  const update = useCallback((patch: Partial<Config>) => {
    const query = configQuery({ ...parseConfig(window.location.search), ...patch });
    const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [config, update];
}
