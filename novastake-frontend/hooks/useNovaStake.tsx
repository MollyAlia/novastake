"use client";

import { useCallback, useMemo } from "react";
import { ethers } from "ethers";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { encryptMultiple } from "@/fhevm/encryption";
import { NovaStakeAddresses } from "@/abi/NovaStakeAddresses";
import { NovaStakeABI } from "@/abi/NovaStakeABI";

export interface CreateStakeParams {
  amount: string; // ETH amount as string
  stakeType: 0 | 1 | 2; // 0: fixed, 1: flexible, 2: locked
  durationDays: number; // Only for fixed/locked
  annualRate: number; // Basis points (e.g., 800 for 8%)
}

export interface UseNovaStakeOptions {
  instance: FhevmInstance | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  chainId: number | undefined;
}

export function useNovaStake(options: UseNovaStakeOptions) {
  const { instance, ethersSigner, ethersReadonlyProvider, chainId } = options;

  const contract = useMemo(() => {
    if (!chainId || !ethersSigner) return undefined;

    const contractInfo = NovaStakeAddresses[chainId.toString() as keyof typeof NovaStakeAddresses];
    if (!contractInfo || !contractInfo.address || contractInfo.address === ethers.ZeroAddress) {
      return undefined;
    }

    return new ethers.Contract(
      contractInfo.address,
      NovaStakeABI.abi,
      ethersSigner
    );
  }, [chainId, ethersSigner]);

  // Read-only contract for calling functions that return encrypted values
  const readonlyContract = useMemo(() => {
    if (!chainId || !ethersReadonlyProvider) return undefined;

    const contractInfo = NovaStakeAddresses[chainId.toString() as keyof typeof NovaStakeAddresses];
    if (!contractInfo || !contractInfo.address || contractInfo.address === ethers.ZeroAddress) {
      return undefined;
    }

    return new ethers.Contract(
      contractInfo.address,
      NovaStakeABI.abi,
      ethersReadonlyProvider
    );
  }, [chainId, ethersReadonlyProvider]);

  const createStake = useCallback(
    async (params: CreateStakeParams) => {
      if (!instance || !contract || !ethersSigner) {
        throw new Error("FHEVM instance, contract, or signer not available");
      }

      const contractAddress = contract.target as `0x${string}`;
      const userAddress = ethersSigner.address as `0x${string}`;

      // Encrypt all inputs in the correct order: amount (256), duration (32), rate (16)
      // The order must match the contract function signature
      const encrypted = await encryptMultiple(instance, contractAddress, userAddress, {
        amount: ethers.parseEther(params.amount),
        duration: params.durationDays,
        rate: params.annualRate,
      });

      // Verify handles array has correct length
      if (encrypted.handles.length < 3) {
        throw new Error(`Expected 3 handles, got ${encrypted.handles.length}`);
      }

      // Call contract with handles in correct order:
      // 1. stakedAmount (euint256) - handles[0]
      // 2. durationDays (euint32) - handles[1]  
      // 3. annualRate (euint16) - handles[2]
      const tx = await contract.createStake(
        encrypted.handles[0], // stakedAmount (externalEuint256)
        params.stakeType,
        encrypted.handles[1], // durationDays (externalEuint32)
        encrypted.handles[2], // annualRate (externalEuint16)
        params.durationDays, // durationDaysPlain (uint32)
        encrypted.inputProof
      );

      await tx.wait();
      return tx;
    },
    [instance, contract, ethersSigner]
  );

  const getStakeInfo = useCallback(
    async (stakeId: number) => {
      if (!contract || !ethersSigner) {
        throw new Error("Contract or signer not available");
      }
      // getStakeInfo returns encrypted values and requires owner authorization
      // First send a transaction to authorize the encrypted values
      const tx = await contract.getStakeInfo(stakeId);
      await tx.wait();
      // Then get the result using staticCall after authorization
      const result = await contract.getStakeInfo.staticCall(stakeId);
      return {
        stakedAmount: result[0],
        durationDays: result[1],
        annualRate: result[2],
        unlockTime: result[3],
        totalReward: result[4],
        stakeType: result[5],
        status: result[6],
        createdAt: result[7],
        unlockedAt: result[8],
        withdrawnAt: result[9],
        unlockTimePlain: result[10],
      };
    },
    [contract, ethersSigner]
  );

  const unlockStake = useCallback(
    async (stakeId: number) => {
      if (!contract) {
        throw new Error("Contract not available");
      }
      const tx = await contract.unlockStake(stakeId);
      await tx.wait();
      return tx;
    },
    [contract]
  );

  const withdrawStake = useCallback(
    async (stakeId: number) => {
      if (!contract) {
        throw new Error("Contract not available");
      }
      const tx = await contract.withdrawStake(stakeId);
      await tx.wait();
      return tx;
    },
    [contract]
  );

  const updateReward = useCallback(
    async (stakeId: number) => {
      if (!contract) {
        throw new Error("Contract not available");
      }
      const tx = await contract.updateReward(stakeId);
      await tx.wait();
      return tx;
    },
    [contract]
  );

  const getUserStakes = useCallback(
    async (userAddress: string) => {
      if (!readonlyContract) {
        throw new Error("Readonly contract not available");
      }
      // getUserStakes is a view function, use staticCall
      return await readonlyContract.getUserStakes.staticCall(userAddress);
    },
    [readonlyContract]
  );

  const getTotalStakedAmount = useCallback(
    async () => {
      if (!contract || !ethersSigner) {
        throw new Error("Contract or signer not available");
      }
      // Send real transaction to authorize and get the handle
      // The function returns the handle and authorizes it
      const tx = await contract.getTotalStakedAmount();
      const receipt = await tx.wait();
      // Parse return value from transaction
      // In ethers v6, we can use staticCall to get the same handle after authorization
      // But since makePubliclyDecryptable was called, any user should be able to decrypt
      // However, we still need to get the handle from the transaction
      // The handle is returned in the transaction, but we need to parse it
      // For now, let's call staticCall to get the handle (it should work after makePubliclyDecryptable)
      return await contract.getTotalStakedAmount.staticCall();
    },
    [contract, ethersSigner]
  );

  const getAverageStakeAmount = useCallback(
    async () => {
      if (!contract || !ethersSigner) {
        throw new Error("Contract or signer not available");
      }
      // Send real transaction to authorize
      const tx = await contract.getAverageStakeAmount();
      await tx.wait();
      // Get result after authorization and makePubliclyDecryptable
      return await contract.getAverageStakeAmount.staticCall();
    },
    [contract, ethersSigner]
  );

  const getAverageAnnualRate = useCallback(
    async () => {
      if (!contract || !ethersSigner) {
        throw new Error("Contract or signer not available");
      }
      // Send real transaction to authorize
      const tx = await contract.getAverageAnnualRate();
      await tx.wait();
      // Get result after authorization and makePubliclyDecryptable
      return await contract.getAverageAnnualRate.staticCall();
    },
    [contract, ethersSigner]
  );

  return {
    contract,
    readonlyContract,
    createStake,
    getStakeInfo,
    unlockStake,
    withdrawStake,
    updateReward,
    getUserStakes,
    getTotalStakedAmount,
    getAverageStakeAmount,
    getAverageAnnualRate,
  };
}
