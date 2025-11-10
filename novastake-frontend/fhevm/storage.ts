// Storage utilities for decryption signatures

export interface DecryptionSignatureStorage {
  [account: string]: {
    signature: string;
    timestamp: number;
  };
}

export function getDecryptionSignature(account: string): string | null {
  if (typeof window === "undefined") return null;
  const key = `fhevm.decryptionSignature.${account.toLowerCase()}`;
  const stored = localStorage.getItem(key);
  if (!stored) return null;
  try {
    const data = JSON.parse(stored);
    return data.signature || null;
  } catch {
    return null;
  }
}

export function saveDecryptionSignature(
  account: string,
  signature: string
): void {
  if (typeof window === "undefined") return;
  const key = `fhevm.decryptionSignature.${account.toLowerCase()}`;
  const data = {
    signature,
    timestamp: Date.now(),
  };
  localStorage.setItem(key, JSON.stringify(data));
}

export function clearDecryptionSignature(account: string): void {
  if (typeof window === "undefined") return;
  const key = `fhevm.decryptionSignature.${account.toLowerCase()}`;
  localStorage.removeItem(key);
}

