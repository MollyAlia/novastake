import { FhevmInstance } from "./fhevmTypes";
import { ethers } from "ethers";
import { FhevmDecryptionSignature } from "./FhevmDecryptionSignature";
import { GenericStringStorage } from "./GenericStringStorage";

/**
 * Default storage instance for decryption signatures
 */
let defaultStorage: GenericStringStorage | null = null;

/**
 * Set default storage for decryption signatures
 */
export function setDecryptionStorage(storage: GenericStringStorage) {
  defaultStorage = storage;
}

/**
 * Get default storage or create a localStorage-based one
 */
function getStorage(): GenericStringStorage {
  if (defaultStorage) {
    return defaultStorage;
  }
  // Use localStorage as fallback
  if (typeof window !== "undefined") {
    return {
      getItem: (key: string) => localStorage.getItem(key),
      setItem: (key: string, value: string) => {
        localStorage.setItem(key, value);
      },
      removeItem: (key: string) => {
        localStorage.removeItem(key);
      },
    };
  }
  throw new Error("Storage not available and window is undefined");
}

/**
 * Decrypt euint256 value
 * Note: Creates a fresh signature for each decryption (no caching)
 */
export async function decrypt256(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  handle: string | any,
  signer?: ethers.Signer
): Promise<bigint> {
  if (!signer) {
    throw new Error("Signer is required for decryption");
  }

  // Convert handle to string if needed
  const handleStr = typeof handle === "string" ? handle : String(handle);

  console.log("[decrypt256] Creating fresh decryption signature (no cache)...");

  // Generate a new keypair for each decryption
  const { publicKey, privateKey } = instance.generateKeypair();

  // Always create a new signature (no caching)
  const sig = await FhevmDecryptionSignature.new(
    instance,
    [contractAddress],
    publicKey,
    privateKey,
    signer
  );

  if (!sig) {
    throw new Error("Failed to create decryption signature");
  }

  console.log("[decrypt256] Signature created, decrypting handle:", handleStr);

  // Decrypt using the signature
  const result = await instance.userDecrypt(
    [{ handle: handleStr, contractAddress }],
    sig.privateKey,
    sig.publicKey,
    sig.signature,
    sig.contractAddresses,
    sig.userAddress,
    sig.startTimestamp,
    sig.durationDays
  );

  console.log("[decrypt256] Decryption result:", result);

  // Access result with proper type handling
  const decryptedValue = result[handleStr as keyof typeof result];
  return (typeof decryptedValue === 'bigint' ? decryptedValue : BigInt(0));
}

/**
 * Decrypt euint32 value
 */
export async function decrypt32(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  handle: string,
  signer?: ethers.Signer
): Promise<number> {
  const result = await decrypt256(instance, contractAddress, userAddress, handle, signer);
  return Number(result);
}

/**
 * Decrypt euint16 value
 */
export async function decrypt16(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  handle: string,
  signer?: ethers.Signer
): Promise<number> {
  const result = await decrypt256(instance, contractAddress, userAddress, handle, signer);
  return Number(result);
}

/**
 * Format decrypted amount for display
 */
export function formatAmount(value: bigint, decimals: number = 18): string {
  return ethers.formatUnits(value, decimals);
}

/**
 * Parse amount string to bigint
 */
export function parseAmount(value: string, decimals: number = 18): bigint {
  return ethers.parseUnits(value, decimals);
}
