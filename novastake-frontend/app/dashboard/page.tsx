"use client";

import { useWallet } from "@/hooks/metamask/useWallet";
import { useFhevm } from "@/hooks/useFhevm";
import { useNovaStake } from "@/hooks/useNovaStake";
import { useEffect, useState } from "react";
import { ethers } from "ethers";
import Link from "next/link";
import { decrypt256, formatAmount } from "@/fhevm/decryption";
import { FhevmInstance } from "@/fhevm/fhevmTypes";

export default function DashboardPage() {
  const wallet = useWallet();
  const { instance } = useFhevm({
    provider: wallet.provider,
    chainId: wallet.chainId,
    enabled: wallet.isConnected,
  });

  const { contract, getUserStakes, getTotalStakedAmount } = useNovaStake({
    instance,
    ethersSigner: wallet.ethersSigner,
    ethersReadonlyProvider: wallet.ethersReadonlyProvider,
    chainId: wallet.chainId,
  });

  const [totalStaked, setTotalStaked] = useState<string>("-");
  const [totalRewards, setTotalRewards] = useState<string>("-");
  const [activeStakes, setActiveStakes] = useState<number>(0);
  const [recentStakes, setRecentStakes] = useState<number[]>([]);

  useEffect(() => {
    if (!wallet.isConnected || !contract || !wallet.accounts || !wallet.accounts[0]) return;

    const fetchDashboardData = async () => {
      try {
        // Get user stakes
        const stakeIds = await getUserStakes(wallet.accounts![0]);
        setActiveStakes(stakeIds.length);
        setRecentStakes(stakeIds.slice(0, 5));

        // Get total staked amount (encrypted)
        // Note: This may fail if contract has no stakes yet or ACL issues
        if (instance && contract && getTotalStakedAmount) {
          try {
            const totalStakedHandle = await getTotalStakedAmount();
            const decrypted = await decrypt256(
              instance,
              contract.target as `0x${string}`,
              wallet.accounts![0] as `0x${string}`,
              totalStakedHandle,
              wallet.ethersSigner
            );
            setTotalStaked(formatAmount(decrypted));
          } catch (error: any) {
            console.warn("Failed to get total staked amount:", error);
            // Set to 0 if call fails (contract may have no stakes yet)
            setTotalStaked("0");
          }
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      }
    };

    fetchDashboardData();
  }, [wallet.isConnected, contract, instance, wallet.accounts, getUserStakes]);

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

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
            Total Staked
          </h2>
          <p className="text-2xl font-bold text-purple-600">{totalStaked} ETH</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
            Total Rewards
          </h2>
          <p className="text-2xl font-bold text-purple-600">{totalRewards} ETH</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
            Active Stakes
          </h2>
          <p className="text-2xl font-bold text-purple-600">{activeStakes}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <Link
            href="/stake/create"
            className="block w-full px-4 py-3 bg-purple-600 text-white text-center rounded-lg hover:bg-purple-700 transition-colors"
          >
            Create New Stake
          </Link>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Recent Stakes</h2>
        {recentStakes.length === 0 ? (
          <p className="text-gray-600 dark:text-gray-400">No stakes yet</p>
        ) : (
          <div className="space-y-2">
            {recentStakes.map((stakeId) => (
              <Link
                key={stakeId}
                href={`/stake/detail?id=${stakeId}`}
                className="block p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Stake #{stakeId}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
