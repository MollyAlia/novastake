"use client";

import { useState, useCallback } from "react";

export interface GenericStringStorage {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
}

export function useInMemoryStorage(): {
  storage: GenericStringStorage;
} {
  const [storage] = useState<GenericStringStorage>(() => ({
    get: async (key: string) => {
      if (typeof window === "undefined") return null;
      return localStorage.getItem(key);
    },
    set: async (key: string, value: string) => {
      if (typeof window === "undefined") return;
      localStorage.setItem(key, value);
    },
    remove: async (key: string) => {
      if (typeof window === "undefined") return;
      localStorage.removeItem(key);
    },
  }));

  return { storage };
}

