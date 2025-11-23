# NovaStake - Privacy-Preserving Staking Platform

A fully homomorphic encryption (FHE) based staking platform that enables private on-chain staking operations using FHEVM.

## Overview

NovaStake is a decentralized staking platform that leverages FHEVM (Fully Homomorphic Encryption Virtual Machine) to enable private staking operations. Users can stake tokens, earn rewards, and manage their stakes while keeping all amounts and calculations encrypted on-chain.

## Features

- **Private Staking**: All stake amounts and rewards are encrypted using FHEVM
- **Reward Calculation**: Automatic reward calculation based on staking duration and annual rate
- **Dashboard**: Real-time encrypted statistics and stake management
- **Multi-Chain Support**: Deployed on Sepolia testnet and local Hardhat network
- **Static Frontend**: Fully static Next.js frontend deployable to any static hosting

## Project Structure

```
.
├── fhevm-hardhat-template/    # Smart contracts and deployment scripts
│   ├── contracts/             # Solidity contracts (NovaStake.sol)
│   ├── deploy/                # Deployment scripts
│   ├── test/                  # Contract tests
│   └── tasks/                 # Hardhat tasks
│
└── novastake-frontend/        # Next.js frontend application
    ├── app/                   # Next.js app directory
    ├── components/            # React components
    ├── hooks/                 # Custom React hooks
    ├── fhevm/                 # FHEVM integration logic
    └── abi/                   # Contract ABIs and addresses
```

## Smart Contracts

### NovaStake.sol

Main staking contract that handles:
- Encrypted stake creation and management
- Reward calculation and updates
- Encrypted statistics (total staked, averages)
- ACL-based decryption authorization

**Deployed Addresses:**
- Sepolia: `0xB83b819C00f61E25AFe45326cF47389897844a51`

## Frontend

Built with Next.js 15, React 19, and FHEVM Relayer SDK v0.3.0.

### Development

```bash
cd novastake-frontend

# Install dependencies
npm install

# Generate ABI from deployed contracts
npm run genabi

# Start development server (local mock)
npm run dev:mock

# Start development server (Sepolia testnet)
npm run dev
```

### Build

```bash
npm run build
```

Static export will be in the `out/` directory.

## Contract Development

```bash
cd fhevm-hardhat-template

# Install dependencies
npm install

# Compile contracts
npm run compile

# Run tests
npm test

# Deploy to Sepolia
npx hardhat deploy --network sepolia --tags NovaStake
```

## Technology Stack

- **Smart Contracts**: Solidity 0.8.27, FHEVM v0.9
- **Frontend**: Next.js 15, React 19, TypeScript
- **FHEVM SDK**: @zama-fhe/relayer-sdk v0.3.0-5
- **Blockchain**: Ethereum (Sepolia testnet)
- **Deployment**: Vercel (frontend)

## Security Features

- All stake amounts encrypted on-chain using FHEVM
- ACL-based decryption authorization
- EIP-712 signatures for decryption requests
- No sensitive data exposed in plaintext

## License

See LICENSE files in respective directories.

## Links

- **Frontend**: https://novastake-frontend.vercel.app
- **Contract (Sepolia)**: https://sepolia.etherscan.io/address/0xB83b819C00f61E25AFe45326cF47389897844a51

