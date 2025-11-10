"use client";

import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h1 className="text-6xl font-bold text-purple-600 dark:text-purple-400 mb-4">
            NovaStake
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300 mb-8">
            Privacy-Preserving Staking Platform
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/dashboard"
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-12">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-semibold mb-2">Privacy Protection</h3>
            <p className="text-gray-600 dark:text-gray-400">
              All staking data is encrypted on-chain using FHEVM
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-semibold mb-2">Encrypted Computing</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Rewards calculated in encrypted state
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-semibold mb-2">Multiple Types</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Fixed, Flexible, and Locked staking options
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

