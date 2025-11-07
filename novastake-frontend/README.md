# NovaStake Frontend

Privacy-preserving staking platform frontend built with Next.js and FHEVM.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Generate ABI from deployed contracts:
```bash
npm run genabi
```

3. Start development server:
```bash
# For local Hardhat node (mock mode)
npm run dev:mock

# For Sepolia testnet (real relayer)
npm run dev
```

## Build

```bash
npm run build
```

The static export will be in the `out/` directory.

## Scripts

- `npm run genabi` - Generate ABI and address mappings from deployments
- `npm run check:static` - Check for static export violations
- `npm run build` - Build static export

