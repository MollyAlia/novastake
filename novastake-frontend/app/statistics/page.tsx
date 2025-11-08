"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/hooks/metamask/useWallet";
import { useFhevm } from "@/hooks/useFhevm";
import { useNovaStake } from "@/hooks/useNovaStake";
import { decrypt256, decrypt16, formatAmount } from "@/fhevm/decryption";

export default function StatisticsPage() {
  const wallet = useWallet();
  const { instance } = useFhevm({
    provider: wallet.provider,
    chainId: wallet.chainId,
    enabled: wallet.isConnected,
  });

  const { contract, getTotalStakedAmount, getAverageStakeAmount, getAverageAnnualRate } = useNovaStake({
    instance,
    ethersSigner: wallet.ethersSigner,
    ethersReadonlyProvider: wallet.ethersReadonlyProvider,
    chainId: wallet.chainId,
  });

  const [totalStaked, setTotalStaked] = useState<string>("-");
  const [totalStakers, setTotalStakers] = useState<number>(0);
  const [avgStakeAmount, setAvgStakeAmount] = useState<string>("-");
  const [avgRate, setAvgRate] = useState<string>("-");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!wallet.isConnected || !contract || !instance || !wallet.accounts![0]) return;

    const fetchStatistics = async () => {
      try {
        setIsLoading(true);
        const contractAddress = contract.target as `0x${string}`;
        const userAddress = wallet.accounts![0] as `0x${string}`;

        // Get total staked amount
        if (getTotalStakedAmount) {
          try {
            const totalStakedHandle = await getTotalStakedAmount();
            const totalStakedDecrypted = await decrypt256(
              instance,
              contractAddress,
              userAddress,
              totalStakedHandle,
              wallet.ethersSigner
            );
            setTotalStaked(formatAmount(totalStakedDecrypted));
          } catch (error) {
            console.warn("Failed to get total staked:", error);
            setTotalStaked("0");
          }
        }

        // Get total stakers (this is a view function, can use contract directly)
        if (contract) {
          try {
            const stakers = await contract.getTotalStakers.staticCall();
            setTotalStakers(Number(stakers));
          } catch (error) {
            console.warn("Failed to get total stakers:", error);
            setTotalStakers(0);
          }
        }

        // Get average stake amount
        if (getAverageStakeAmount) {
          try {
            const avgAmountHandle = await getAverageStakeAmount();
            const avgAmountDecrypted = await decrypt256(
              instance,
              contractAddress,
              userAddress,
              avgAmountHandle,
              wallet.ethersSigner
            );
            setAvgStakeAmount(formatAmount(avgAmountDecrypted));
          } catch (error) {
            console.warn("Failed to get average stake:", error);
            setAvgStakeAmount("0");
          }
        }

        // Get average rate
        if (getAverageAnnualRate) {
          try {
            const avgRateHandle = await getAverageAnnualRate();
            const avgRateDecrypted = await decrypt16(
              instance,
              contractAddress,
              userAddress,
              avgRateHandle,
              wallet.ethersSigner
            );
            setAvgRate((Number(avgRateDecrypted) / 100).toFixed(2) + "%");
          } catch (error) {
            console.warn("Failed to get average rate:", error);
            setAvgRate("0%");
          }
        }
      } catch (error) {
        console.error("Failed to fetch statistics:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStatistics();
  }, [wallet.isConnected, contract, instance, wallet.accounts]);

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
      <h1 className="text-3xl font-bold mb-6">Statistics</h1>

      {isLoading ? (
        <div className="text-center py-12">Loading statistics...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
              Total Staked
            </h2>
            <p className="text-3xl font-bold text-purple-600">{totalStaked} ETH</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
              Total Stakers
            </h2>
            <p className="text-3xl font-bold text-purple-600">{totalStakers}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
              Average Stake
            </h2>
            <p className="text-3xl font-bold text-purple-600">{avgStakeAmount} ETH</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
              Average Rate
            </h2>
            <p className="text-3xl font-bold text-purple-600">{avgRate}</p>
          </div>
        </div>
      )}
    </div>
  );
}
