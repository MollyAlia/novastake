"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/hooks/metamask/useWallet";
import { useFhevm } from "@/hooks/useFhevm";
import { useNovaStake } from "@/hooks/useNovaStake";
import { decrypt256, formatAmount } from "@/fhevm/decryption";
import Link from "next/link";

export default function HistoryPage() {
  const wallet = useWallet();
  const { instance } = useFhevm({
    provider: wallet.provider,
    chainId: wallet.chainId,
    enabled: wallet.isConnected,
  });

  const { contract, getUserStakes, getStakeInfo } = useNovaStake({
    instance,
    ethersSigner: wallet.ethersSigner,
    ethersReadonlyProvider: wallet.ethersReadonlyProvider,
    chainId: wallet.chainId,
  });

  const [stakes, setStakes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "unlocked" | "withdrawn">("all");

  useEffect(() => {
    if (!wallet.isConnected || !contract || !instance || !wallet.accounts![0]) return;

    const fetchStakes = async () => {
      try {
        setIsLoading(true);
        const stakeIds = await getUserStakes(wallet.accounts![0]);
        
        const contractAddress = contract.target as `0x${string}`;
        const userAddress = wallet.accounts![0] as `0x${string}`;

        const stakePromises = stakeIds.map(async (stakeId: any) => {
          const info = await getStakeInfo(Number(stakeId));
          let decryptedAmount = "0";
          
          try {
            const amount = await decrypt256(instance, contractAddress, userAddress, info.stakedAmount, wallet.ethersSigner);
            decryptedAmount = formatAmount(amount);
          } catch (e) {
            console.error("Failed to decrypt amount:", e);
          }

          return {
            id: Number(stakeId),
            stakeType: info.stakeType,
            status: info.status,
            amount: decryptedAmount,
          };
        });

        const stakesData = await Promise.all(stakePromises);
        setStakes(stakesData);
      } catch (error) {
        console.error("Failed to fetch stakes:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStakes();
  }, [wallet.isConnected, contract, instance, wallet.accounts, getUserStakes, getStakeInfo]);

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

  const filteredStakes = stakes.filter((stake) => {
    if (filter === "all") return true;
    const statusMap: Record<string, number> = { active: 0, unlocked: 1, withdrawn: 2 };
    return stake.status === statusMap[filter];
  });

  const stakeTypeNames = ["Fixed", "Flexible", "Locked"];
  const statusNames = ["Active", "Unlocked", "Withdrawn"];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Stake History</h1>
        <div className="flex gap-2">
          {(["all", "active", "unlocked", "withdrawn"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg ${
                filter === f
                  ? "bg-purple-600 text-white"
                  : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12">Loading...</div>
      ) : filteredStakes.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow text-center">
          <p className="text-gray-600 dark:text-gray-400">No stakes found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredStakes.map((stake) => (
            <Link
              key={stake.id}
              href={`/stake/detail?id=${stake.id}`}
              className="block bg-white dark:bg-gray-800 p-6 rounded-lg shadow hover:shadow-lg transition-shadow"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-semibold">Stake #{stake.id}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {stakeTypeNames[stake.stakeType]} • {statusNames[stake.status]}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-purple-600">{stake.amount} ETH</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
