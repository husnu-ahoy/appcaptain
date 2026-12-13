"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { OnboardingConfig, SerializedBoat } from "../types";

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.code === "SESSION_EXPIRED") {
      return "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.";
    }
    if (err.status === 401) {
      return "Bu işlem için giriş yapmanız gerekiyor.";
    }
    return err.message;
  }
  return fallback;
}

/**
 * Loads config + a single boat for the wizard and exposes a local boat setter
 * so steps can optimistically apply the server's returned state.
 * Config is re-resolved whenever listing models on the boat change.
 */
export function useBoatWizard(boatId: string) {
  const [config, setConfig] = useState<OnboardingConfig | null>(null);
  const [boat, setBoatState] = useState<SerializedBoat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshConfig = useCallback(async (modelKeys: string[]) => {
    const cfg = await api.getConfig(modelKeys.length > 0 ? modelKeys : undefined);
    setConfig(cfg);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBoatState(null);
    setConfig(null);

    api
      .getBoat(boatId)
      .then(async (b) => {
        if (cancelled) return;
        if (b.id !== boatId) return;
        setBoatState(b);
        await refreshConfig(b.listingModels.map((m) => m.key));
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Yüklenemedi"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boatId, refreshConfig]);

  const setBoat = useCallback(
    async (b: SerializedBoat) => {
      setBoatState(b);
      await refreshConfig(b.listingModels.map((m) => m.key));
    },
    [refreshConfig]
  );

  const reload = useCallback(async () => {
    const b = await api.getBoat(boatId);
    setBoatState(b);
    await refreshConfig(b.listingModels.map((m) => m.key));
    return b;
  }, [boatId, refreshConfig]);

  return { config, boat, setBoat, error, loading, reload };
}
