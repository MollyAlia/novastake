"use client";

import { useState, useEffect, useCallback } from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { decrypt256, formatAmount } from "@/fhevm/decryption";
import { useNovaStake } from "./useNovaStake";

export interface UseStakeRewardOptions {
  stakeId: number;
  instance: FhevmInstance | undefined;
  ethersSigner: any;
  chainId: number | undefined;
  contractAddress: string | undefined;
}

export function useStakeReward(options: UseStakeRewardOptions) {
  const { stakeId, instance, ethersSigner, chainId, contractAddress } = options;
  const { updateReward, getStakeInfo } = useNovaStake({
    instance,
    ethersSigner,
    ethersReadonlyProvider: undefined, // Not needed for update operations
    chainId,
  });

  const [reward, setReward] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchReward = useCallback(async () => {
    if (!instance || !ethersSigner || !contractAddress) return;

    try {
      const stakeInfo = await getStakeInfo(stakeId);
      const encryptedReward = stakeInfo.totalReward;

      // Decrypt reward
      const decryptedReward = await decrypt256(
        instance,
        contractAddress as `0x${string}`,
        ethersSigner.address as `0x${string}`,
        encryptedReward
      );

      setReward(formatAmount(decryptedReward));
    } catch (error) {
      console.error("Failed to fetch reward:", error);
    }
  }, [instance, ethersSigner, contractAddress, stakeId, getStakeInfo]);

  const updateRewardAmount = useCallback(async () => {
    if (!instance || !ethersSigner) return;

    setIsUpdating(true);
    try {
      await updateReward(stakeId);
      await fetchReward();
    } catch (error) {
      console.error("Failed to update reward:", error);
    } finally {
      setIsUpdating(false);
    }
  }, [instance, ethersSigner, stakeId, updateReward, fetchReward]);

  // Auto update every 5 minutes
  useEffect(() => {
    fetchReward();
    const interval = setInterval(fetchReward, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchReward]);

  return {
    reward,
    updateReward: updateRewardAmount,
    isUpdating,
  };
}

