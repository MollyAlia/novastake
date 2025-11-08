"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useWallet } from "@/hooks/metamask/useWallet";
import { useFhevm } from "@/hooks/useFhevm";
import { useNovaStake } from "@/hooks/useNovaStake";
import { useStakeReward } from "@/hooks/useStakeReward";
import { decrypt256, decrypt32, decrypt16, formatAmount } from "@/fhevm/decryption";
import { ethers } from "ethers";

function StakeDetailContent() {
  const searchParams = useSearchParams();
  const stakeId = parseInt(searchParams.get("id") || "0");
  
  const wallet = useWallet();
  const { instance } = useFhevm({
    provider: wallet.provider,
    chainId: wallet.chainId,
    enabled: wallet.isConnected,
  });

  const { contract, getStakeInfo, unlockStake, withdrawStake, updateReward } = useNovaStake({
    instance,
    ethersSigner: wallet.ethersSigner,
    ethersReadonlyProvider: wallet.ethersReadonlyProvider,
    chainId: wallet.chainId,
  });

  const [stakeInfo, setStakeInfo] = useState<any>(null);
  const [decryptedInfo, setDecryptedInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [canUnlock, setCanUnlock] = useState(false);
  const [isUpdatingReward, setIsUpdatingReward] = useState(false);

  useEffect(() => {
    if (!contract || !instance || !wallet.accounts![0]) return;

    const fetchStakeInfo = async () => {
      try {
        setIsLoading(true);
        const info = await getStakeInfo(stakeId);
        setStakeInfo(info);

        // Decrypt stake information
        if (instance && contract) {
          const contractAddress = contract.target as `0x${string}`;
          const userAddress = wallet.accounts![0] as `0x${string}`;

          const [amount, duration, rate, reward] = await Promise.all([
            decrypt256(instance, contractAddress, userAddress, info.stakedAmount, wallet.ethersSigner),
            decrypt32(instance, contractAddress, userAddress, info.durationDays, wallet.ethersSigner),
            decrypt16(instance, contractAddress, userAddress, info.annualRate, wallet.ethersSigner),
            decrypt256(instance, contractAddress, userAddress, info.totalReward, wallet.ethersSigner),
          ]);

          setDecryptedInfo({
            amount: formatAmount(amount),
            duration: Number(duration),
            rate: Number(rate) / 100, // Convert basis points to percentage
            reward: formatAmount(reward),
          });

          // Calculate elapsed time to show when reward will appear
          const elapsedTime = Date.now() / 1000 - Number(info.createdAt);
          const elapsedDays = elapsedTime / (24 * 60 * 60);
          
          // If reward is 0 and stake is active, suggest updating reward
          if (reward === BigInt(0) && info.status === 0 && elapsedDays >= 1) {
            // Reward should be available after 1 day, but might need to be updated
            console.log("Reward may need to be updated. Elapsed days:", elapsedDays);
          }
        }

        // Check if can unlock
        const canUnlockResult = await contract.canUnlock(stakeId);
        setCanUnlock(canUnlockResult);
      } catch (error) {
        console.error("Failed to fetch stake info:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStakeInfo();
  }, [stakeId, contract, instance, wallet.accounts, getStakeInfo]);

  const handleUnlock = async () => {
    if (!contract) return;
    try {
      await unlockStake(stakeId);
      setCanUnlock(false);
    } catch (error) {
      console.error("Failed to unlock:", error);
    }
  };

  const handleWithdraw = async () => {
    if (!contract) return;
    try {
      await withdrawStake(stakeId);
      // Redirect to dashboard
      window.location.href = "/dashboard";
    } catch (error) {
      console.error("Failed to withdraw:", error);
    }
  };

  const handleUpdateReward = async () => {
    if (!contract || !instance || !wallet.accounts![0]) return;
    
    // Check if stake is active before attempting update
    if (!stakeInfo || Number(stakeInfo.status) !== 0) {
      alert(`Cannot update reward: Stake is not active (Status: ${stakeInfo ? statusNames[stakeInfo.status] : 'Unknown'})`);
      return;
    }
    
    try {
      setIsUpdatingReward(true);
      console.log("Updating reward for stake:", stakeId);
      
      // Update reward on-chain
      const tx = await updateReward(stakeId);
      console.log("Update reward transaction sent:", tx.hash);
      const receipt = await tx.wait();
      console.log("Update reward transaction confirmed, block:", receipt?.blockNumber);
      
      // Wait longer for the FHEVM node to process the events
      // The Mock node needs time to parse events after a transaction
      console.log("Waiting for FHEVM node to process events...");
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Refresh stake info to get updated reward
      // Note: getStakeInfo will send a transaction to authorize, then use staticCall to get the handle
      console.log("Fetching updated stake info...");
      const info = await getStakeInfo(stakeId);
      setStakeInfo(info);

      // Wait a bit more before decrypting to ensure events are fully processed
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Decrypt updated reward
      if (instance && contract) {
        const contractAddress = contract.target as `0x${string}`;
        const userAddress = wallet.accounts![0] as `0x${string}`;
        
        try {
          console.log("Decrypting updated values...");
          // Try to decrypt, but if it fails due to event parsing, just refresh the page
          const [amount, duration, rate, reward] = await Promise.all([
            decrypt256(instance, contractAddress, userAddress, info.stakedAmount, wallet.ethersSigner),
            decrypt32(instance, contractAddress, userAddress, info.durationDays, wallet.ethersSigner),
            decrypt16(instance, contractAddress, userAddress, info.annualRate, wallet.ethersSigner),
            decrypt256(instance, contractAddress, userAddress, info.totalReward, wallet.ethersSigner),
          ]).catch(async (e) => {
            // If decryption fails due to event parsing issues, wait longer and retry once
            if (e?.message?.includes("Parse event") || e?.data?.message?.includes("Parse event")) {
              console.warn("FHEVM event parsing issue detected, waiting longer and retrying...");
              await new Promise(resolve => setTimeout(resolve, 3000));
              return Promise.all([
                decrypt256(instance, contractAddress, userAddress, info.stakedAmount, wallet.ethersSigner),
                decrypt32(instance, contractAddress, userAddress, info.durationDays, wallet.ethersSigner),
                decrypt16(instance, contractAddress, userAddress, info.annualRate, wallet.ethersSigner),
                decrypt256(instance, contractAddress, userAddress, info.totalReward, wallet.ethersSigner),
              ]);
            }
            throw e;
          });

          setDecryptedInfo({
            amount: formatAmount(amount),
            duration: Number(duration),
            rate: Number(rate) / 100,
            reward: formatAmount(reward),
          });
          
          console.log("Reward updated successfully:", formatAmount(reward));
          
          // Show success message if reward is still 0 (might be due to elapsed days < 1)
          const elapsedDays = (Date.now() / 1000 - Number(info.createdAt)) / (24 * 60 * 60);
          if (reward === BigInt(0) && elapsedDays < 1) {
            console.log(`Reward is 0 because only ${elapsedDays.toFixed(2)} days have elapsed. Rewards are calculated daily.`);
          }
        } catch (decryptError) {
          console.error("Failed to decrypt after update:", decryptError);
          // Transaction succeeded, so just prompt user to refresh
          alert("Reward was successfully updated on-chain! However, there was an issue decrypting the new value. Please refresh the page to see the updated reward.");
          // Refresh the page automatically
          window.location.reload();
        }
      }
    } catch (error: any) {
      console.error("Failed to update reward:", error);
      
      // Try to extract error message
      let errorMessage = "Failed to update reward";
      if (error?.reason) {
        errorMessage = error.reason;
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (error?.data?.message) {
        errorMessage = error.data.message;
      }
      
      // Check if it's a revert due to stake not being active
      if (errorMessage.includes("not active") || errorMessage.includes("Stake is not active")) {
        alert("Cannot update reward: Stake is not active. Please check the stake status.");
      } else {
        alert(`Failed to update reward: ${errorMessage}`);
      }
    } finally {
      setIsUpdatingReward(false);
    }
  };

  if (!wallet.isConnected) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <h1 className="text-3xl font-bold mb-4">Please Connect Your Wallet</h1>
          <button
            onClick={wallet.connect}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">Loading...</div>
      </div>
    );
  }

  const stakeTypeNames = ["Fixed Term", "Flexible", "Locked"];
  const statusNames = ["Active", "Unlocked", "Withdrawn"];
  
  // Debug: Log stake info to see what we're working with
  if (stakeInfo) {
    console.log("Stake Info:", {
      status: stakeInfo.status,
      statusType: typeof stakeInfo.status,
      statusName: statusNames[stakeInfo.status],
      canUnlock,
      stakeId,
    });
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">Stake Details #{stakeId}</h1>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Stake Information</h2>
          {decryptedInfo && (
            <div className="space-y-2">
              <div>
                <span className="text-gray-600 dark:text-gray-400">Amount: </span>
                <span className="font-semibold">{decryptedInfo.amount} ETH</span>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Duration: </span>
                <span className="font-semibold">{decryptedInfo.duration} days</span>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Annual Rate: </span>
                <span className="font-semibold">{decryptedInfo.rate}%</span>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Type: </span>
                <span className="font-semibold">
                  {stakeInfo ? stakeTypeNames[stakeInfo.stakeType] : "-"}
                </span>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Status: </span>
                <span className="font-semibold">
                  {stakeInfo ? statusNames[stakeInfo.status] : "-"}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Reward Information</h2>
          {decryptedInfo && stakeInfo ? (
            <div className="space-y-3">
              <div>
                <span className="text-gray-600 dark:text-gray-400">Current Reward: </span>
                <span className="font-semibold text-purple-600">{decryptedInfo.reward} ETH</span>
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                <p>Rewards are calculated based on elapsed days since stake creation.</p>
                <p className="mt-1">Click "Update Reward" to refresh your current reward.</p>
              </div>
              <button
                onClick={handleUpdateReward}
                disabled={isUpdatingReward || Number(stakeInfo.status) !== 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUpdatingReward ? "Updating..." : "Update Reward"}
              </button>
              {Number(stakeInfo.status) !== 0 && (
                <div className="text-sm text-orange-500 dark:text-orange-400">
                  Reward update is only available for active stakes. Current status: {statusNames[stakeInfo.status] || `Unknown (${stakeInfo.status})`}
                </div>
              )}
            </div>
          ) : (
            <div className="text-gray-500">Loading reward information...</div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Actions</h2>
        {stakeInfo ? (
          <div className="space-y-4">
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Stake Status: <span className="font-semibold">{statusNames[stakeInfo.status] || `Unknown (${stakeInfo.status})`}</span>
            </div>
            <div className="flex flex-wrap gap-4">
              {Number(stakeInfo.status) === 0 && (
                <button
                  onClick={handleUpdateReward}
                  disabled={isUpdatingReward}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdatingReward ? "Updating Reward..." : "Update Reward"}
                </button>
              )}
              {Number(stakeInfo.status) === 0 && canUnlock && (
                <button
                  onClick={handleUnlock}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Unlock Stake
                </button>
              )}
              {Number(stakeInfo.status) === 1 && (
                <button
                  onClick={handleWithdraw}
                  className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Withdraw Stake
                </button>
              )}
              {Number(stakeInfo.status) !== 0 && Number(stakeInfo.status) !== 1 && (
                <div className="text-gray-500">No actions available for this stake status ({stakeInfo.status}).</div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-gray-500">Loading actions...</div>
        )}
      </div>
    </div>
  );
}

export default function StakeDetailPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-8">Loading...</div>}>
      <StakeDetailContent />
    </Suspense>
  );
}
