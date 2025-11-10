import { FhevmInstance } from "./fhevmTypes";
import { ethers } from "ethers";

export interface EncryptedInput {
  handles: string[];
  inputProof: string;
}

/**
 * Convert Uint8Array to hex string
 */
function toHexString(data: Uint8Array | string): string {
  if (typeof data === "string") return data;
  return "0x" + Array.from(data).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Convert Uint8Array handle to hex string (alias for clarity)
 */
function handleToString(handle: Uint8Array | string): string {
  return toHexString(handle);
}

/**
 * Encrypt staking amount (euint256)
 */
export async function encryptAmount(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  amount: bigint | string
): Promise<EncryptedInput> {
  const amountBigInt = typeof amount === "string" ? BigInt(amount) : amount;
  const input = instance.createEncryptedInput(contractAddress, userAddress);
  input.add256(amountBigInt);
  const encrypted = await input.encrypt();
  return {
    handles: encrypted.handles.map(handleToString),
    inputProof: toHexString(encrypted.inputProof),
  };
}

/**
 * Encrypt duration in days (euint32)
 */
export async function encryptDuration(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  durationDays: number
): Promise<EncryptedInput> {
  const input = instance.createEncryptedInput(contractAddress, userAddress);
  input.add32(durationDays);
  const encrypted = await input.encrypt();
  return {
    handles: encrypted.handles.map(handleToString),
    inputProof: toHexString(encrypted.inputProof),
  };
}

/**
 * Encrypt annual rate in basis points (euint16)
 */
export async function encryptRate(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  annualRate: number
): Promise<EncryptedInput> {
  const input = instance.createEncryptedInput(contractAddress, userAddress);
  input.add16(annualRate);
  const encrypted = await input.encrypt();
  return {
    handles: encrypted.handles.map(handleToString),
    inputProof: toHexString(encrypted.inputProof),
  };
}

/**
 * Encrypt multiple values together (for batch encryption)
 */
export async function encryptMultiple(
  instance: FhevmInstance,
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
  values: {
    amount?: bigint | string;
    duration?: number;
    rate?: number;
  }
): Promise<EncryptedInput> {
  const input = instance.createEncryptedInput(contractAddress, userAddress);
  
  if (values.amount !== undefined) {
    const amountBigInt = typeof values.amount === "string" ? BigInt(values.amount) : values.amount;
    input.add256(amountBigInt);
  }
  if (values.duration !== undefined) {
    input.add32(values.duration);
  }
  if (values.rate !== undefined) {
    input.add16(values.rate);
  }

  const encrypted = await input.encrypt();
  return {
    handles: encrypted.handles.map(handleToString),
    inputProof: toHexString(encrypted.inputProof),
  };
}

