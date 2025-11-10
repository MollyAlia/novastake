"use client";

import { ethers } from "ethers";
import { useEffect, useState, useCallback, useRef } from "react";

export interface WalletState {
  provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  accounts: string[] | undefined;
  isConnected: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
}

export function useWallet(): WalletState {
  const [provider, setProvider] = useState<ethers.Eip1193Provider | undefined>();
  const [chainId, setChainId] = useState<number | undefined>();
  const [accounts, setAccounts] = useState<string[] | undefined>();
  const [isConnected, setIsConnected] = useState(false);
  const [ethersSigner, setEthersSigner] = useState<ethers.JsonRpcSigner | undefined>();
  const [ethersReadonlyProvider, setEthersReadonlyProvider] = useState<ethers.ContractRunner | undefined>();

  // Persistent storage keys
  const LAST_CONNECTOR_ID_KEY = "wallet.lastConnectorId";
  const LAST_ACCOUNTS_KEY = "wallet.lastAccounts";
  const LAST_CHAIN_ID_KEY = "wallet.lastChainId";
  const CONNECTED_KEY = "wallet.connected";

  // Restore connection on mount
  useEffect(() => {
    const restoreConnection = async () => {
      if (typeof window === "undefined") return;
      
      const lastConnectorId = localStorage.getItem(LAST_CONNECTOR_ID_KEY);
      const lastAccounts = localStorage.getItem(LAST_ACCOUNTS_KEY);
      
      if (!lastConnectorId || !lastAccounts) return;

      try {
        const ethereum = (window as any).ethereum;
        if (!ethereum) return;

        // Use eth_accounts for silent restore
        const restoredAccounts = await ethereum.request({
          method: "eth_accounts",
        });

        if (restoredAccounts && restoredAccounts.length > 0) {
          const chainId = await ethereum.request({ method: "eth_chainId" });
          setProvider(ethereum);
          setChainId(Number.parseInt(chainId as string, 16));
          setAccounts(restoredAccounts);
          setIsConnected(true);
        }
      } catch (error) {
        console.error("Failed to restore connection:", error);
      }
    };

    restoreConnection();
  }, []);

  // Setup ethers providers when connected
  useEffect(() => {
    if (!provider || !chainId || !accounts || accounts.length === 0) {
      setEthersSigner(undefined);
      setEthersReadonlyProvider(undefined);
      return;
    }

    const bp = new ethers.BrowserProvider(provider);
    const signer = new ethers.JsonRpcSigner(bp, accounts[0]);
    setEthersSigner(signer);
    setEthersReadonlyProvider(bp);
  }, [provider, chainId, accounts]);

  // Listen to account and chain changes
  useEffect(() => {
    if (!provider || typeof window === "undefined") return;

    const ethereum = (window as any).ethereum;
    if (!ethereum) return;

    const handleAccountsChanged = (newAccounts: string[]) => {
      if (newAccounts.length === 0) {
        disconnect();
      } else {
        setAccounts(newAccounts);
        localStorage.setItem(LAST_ACCOUNTS_KEY, JSON.stringify(newAccounts));
      }
    };

    const handleChainChanged = (newChainId: string) => {
      const chainIdNum = Number.parseInt(newChainId, 16);
      setChainId(chainIdNum);
      localStorage.setItem(LAST_CHAIN_ID_KEY, chainIdNum.toString());
    };

    const handleConnect = () => {
      setIsConnected(true);
      localStorage.setItem(CONNECTED_KEY, "true");
    };

    const handleDisconnect = () => {
      disconnect();
    };

    // Use window.ethereum for event listeners
    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);
    ethereum.on("connect", handleConnect);
    ethereum.on("disconnect", handleDisconnect);

    return () => {
      ethereum.removeListener("accountsChanged", handleAccountsChanged);
      ethereum.removeListener("chainChanged", handleChainChanged);
      ethereum.removeListener("connect", handleConnect);
      ethereum.removeListener("disconnect", handleDisconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const connect = useCallback(async () => {
    if (typeof window === "undefined") return;

    try {
      const ethereum = (window as any).ethereum;
      if (!ethereum) {
        alert("Please install MetaMask!");
        return;
      }

      // Request connection
      const accounts = await ethereum.request({
        method: "eth_requestAccounts",
      });

      const chainId = await ethereum.request({ method: "eth_chainId" });

      setProvider(ethereum);
      setChainId(Number.parseInt(chainId as string, 16));
      setAccounts(accounts);
      setIsConnected(true);

      // Persist connection info
      localStorage.setItem(LAST_CONNECTOR_ID_KEY, "metamask");
      localStorage.setItem(LAST_ACCOUNTS_KEY, JSON.stringify(accounts));
      localStorage.setItem(LAST_CHAIN_ID_KEY, chainId as string);
      localStorage.setItem(CONNECTED_KEY, "true");
    } catch (error) {
      console.error("Failed to connect:", error);
    }
  }, []);

  const disconnect = useCallback(() => {
    setProvider(undefined);
    setChainId(undefined);
    setAccounts(undefined);
    setIsConnected(false);

    // Clear persisted data
    localStorage.removeItem(LAST_CONNECTOR_ID_KEY);
    localStorage.removeItem(LAST_ACCOUNTS_KEY);
    localStorage.removeItem(LAST_CHAIN_ID_KEY);
    localStorage.removeItem(CONNECTED_KEY);
  }, []);

  return {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    disconnect,
    ethersSigner,
    ethersReadonlyProvider,
  };
}
