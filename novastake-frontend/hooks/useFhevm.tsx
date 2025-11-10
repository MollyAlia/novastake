"use client";

import { useEffect, useState, useRef } from "react";
import { ethers } from "ethers";
import { createFhevmInstance, FhevmAbortError } from "@/fhevm/internal/fhevm";
import { FhevmInstance } from "@/fhevm/fhevmTypes";

export interface UseFhevmOptions {
  provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  initialMockChains?: Readonly<Record<number, string>>;
  enabled?: boolean;
}

export interface UseFhevmResult {
  instance: FhevmInstance | undefined;
  status: "idle" | "loading" | "ready" | "error";
  error: Error | undefined;
}

export function useFhevm(options: UseFhevmOptions): UseFhevmResult {
  const { provider, chainId, initialMockChains, enabled = true } = options;
  const [instance, setInstance] = useState<FhevmInstance | undefined>();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<Error | undefined>();

  const abortControllerRef = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    if (!enabled || !provider || !chainId) {
      setInstance(undefined);
      setStatus("idle");
      setError(undefined);
      return;
    }

    // Abort previous instance creation
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setStatus("loading");
    setError(undefined);

    const createInstance = async () => {
      try {
        const fhevmInstance = await createFhevmInstance({
          provider,
          mockChains: initialMockChains as Record<number, string> | undefined,
          signal: abortController.signal,
          onStatusChange: (status) => {
            console.log("[useFhevm] Status:", status);
          },
        });

        if (abortController.signal.aborted) {
          return;
        }

        setInstance(fhevmInstance);
        setStatus("ready");
      } catch (err) {
        if (err instanceof FhevmAbortError) {
          // Ignore abort errors
          return;
        }
        console.error("[useFhevm] Error:", err);
        setError(err as Error);
        setStatus("error");
      }
    };

    createInstance();

    return () => {
      abortController.abort();
    };
  }, [provider, chainId, enabled, initialMockChains]);

  return {
    instance,
    status,
    error,
  };
}

