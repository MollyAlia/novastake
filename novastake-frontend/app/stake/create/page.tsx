"use client";

import { useState } from "react";
import { useWallet } from "@/hooks/metamask/useWallet";
import { useFhevm } from "@/hooks/useFhevm";
import { useNovaStake } from "@/hooks/useNovaStake";
import { ethers } from "ethers";
import { useRouter } from "next/navigation";

export default function CreateStakePage() {
  const router = useRouter();
  const wallet = useWallet();
  const { instance } = useFhevm({
    provider: wallet.provider,
    chainId: wallet.chainId,
    enabled: wallet.isConnected,
  });

  const { createStake } = useNovaStake({
    instance,
    ethersSigner: wallet.ethersSigner,
    ethersReadonlyProvider: wallet.ethersReadonlyProvider,
    chainId: wallet.chainId,
  });

  const [amount, setAmount] = useState("");
  const [stakeType, setStakeType] = useState<0 | 1 | 2>(0);
  const [durationDays, setDurationDays] = useState("30");
  const [annualRate, setAnnualRate] = useState("8");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.isConnected || !instance) {
      setError("Please connect your wallet");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const tx = await createStake({
        amount,
        stakeType,
        durationDays: stakeType === 1 ? 0 : parseInt(durationDays),
        annualRate: Math.round(parseFloat(annualRate) * 100), // Convert to basis points
      });

      // Wait for transaction confirmation
      await tx.wait();

      // Redirect to dashboard
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Failed to create stake");
    } finally {
      setIsSubmitting(false);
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

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Create Stake</h1>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow space-y-6">
        <div>
          <label className="block text-sm font-medium mb-2">Staking Amount (ETH)</label>
          <input
            type="number"
            step="0.001"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Stake Type</label>
          <div className="space-y-2">
            <label className="flex items-center">
              <input
                type="radio"
                value="0"
                checked={stakeType === 0}
                onChange={() => setStakeType(0)}
                className="mr-2"
              />
              Fixed Term (with duration)
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                value="1"
                checked={stakeType === 1}
                onChange={() => setStakeType(1)}
                className="mr-2"
              />
              Flexible (unlock anytime)
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                value="2"
                checked={stakeType === 2}
                onChange={() => setStakeType(2)}
                className="mr-2"
              />
              Locked (fixed duration, must withdraw all)
            </label>
          </div>
        </div>

        {stakeType !== 1 && (
          <div>
            <label className="block text-sm font-medium mb-2">Duration (Days)</label>
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
            >
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="60">60 days</option>
              <option value="90">90 days</option>
              <option value="180">180 days</option>
              <option value="365">365 days</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2">Annual Interest Rate (%)</label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="100"
            value={annualRate}
            onChange={(e) => setAnnualRate(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
            required
          />
        </div>

        {error && (
          <div className="p-3 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded-lg">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? "Creating..." : "Create Stake"}
        </button>
      </form>
    </div>
  );
}
