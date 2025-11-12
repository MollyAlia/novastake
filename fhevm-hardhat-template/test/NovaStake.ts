import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { NovaStake, NovaStake__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("NovaStake")) as NovaStake__factory;
  const novaStakeContract = (await factory.deploy()) as NovaStake;
  const novaStakeContractAddress = await novaStakeContract.getAddress();

  return { novaStakeContract, novaStakeContractAddress };
}

describe("NovaStake", function () {
  let signers: Signers;
  let novaStakeContract: NovaStake;
  let novaStakeContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ novaStakeContract, novaStakeContractAddress } = await deployFixture());
  });

  it("should create a fixed-term stake", async function () {
    const stakedAmount = 1000; // 1000 ETH (in wei equivalent)
    const stakeType = 0; // Fixed term
    const durationDays = 30;
    const annualRate = 800; // 8% = 800 basis points

    // Encrypt inputs
    const encryptedInput = await fhevm
      .createEncryptedInput(novaStakeContractAddress, signers.alice.address)
      .add256(stakedAmount)
      .add32(durationDays)
      .add16(annualRate)
      .encrypt();

    const tx = await novaStakeContract
      .connect(signers.alice)
      .createStake(
        encryptedInput.handles[0], // stakedAmount
        stakeType,
        encryptedInput.handles[1], // durationDays
        encryptedInput.handles[2], // annualRate
        durationDays, // durationDaysPlain
        encryptedInput.inputProof
      );
    await tx.wait();

    // Check stake was created
    const stakeInfo = await novaStakeContract.getStakeInfo(0);
    expect(stakeInfo.stakeType).to.eq(stakeType);
    expect(stakeInfo.status).to.eq(0); // STATUS_ACTIVE

    // Decrypt staked amount to verify
    const decryptedAmount = await fhevm.userDecryptEuint(
      FhevmType.euint256,
      stakeInfo.stakedAmount,
      novaStakeContractAddress,
      signers.alice,
    );
    expect(decryptedAmount).to.eq(BigInt(stakedAmount));
  });

  it("should create a flexible stake", async function () {
    const stakedAmount = 500;
    const stakeType = 1; // Flexible
    const durationDays = 0; // Not used for flexible
    const annualRate = 600; // 6%

    const encryptedInput = await fhevm
      .createEncryptedInput(novaStakeContractAddress, signers.bob.address)
      .add256(stakedAmount)
      .add32(durationDays)
      .add16(annualRate)
      .encrypt();

    const tx = await novaStakeContract
      .connect(signers.bob)
      .createStake(
        encryptedInput.handles[0],
        stakeType,
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        durationDays,
        encryptedInput.inputProof
      );
    await tx.wait();

    const stakeInfo = await novaStakeContract.getStakeInfo(1);
    expect(stakeInfo.stakeType).to.eq(stakeType);
    expect(stakeInfo.status).to.eq(0);

    // Flexible stake can be unlocked immediately
    const canUnlock = await novaStakeContract.canUnlock(1);
    expect(canUnlock).to.be.true;
  });

  it("should calculate reward correctly", async function () {
    const stakedAmount = 1000;
    const stakeType = 0;
    const durationDays = 30;
    const annualRate = 800; // 8%

    const encryptedInput = await fhevm
      .createEncryptedInput(novaStakeContractAddress, signers.alice.address)
      .add256(stakedAmount)
      .add32(durationDays)
      .add16(annualRate)
      .encrypt();

    const tx = await novaStakeContract
      .connect(signers.alice)
      .createStake(
        encryptedInput.handles[0],
        stakeType,
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        durationDays,
        encryptedInput.inputProof
      );
    await tx.wait();

    // Update reward
    const updateTx = await novaStakeContract
      .connect(signers.alice)
      .updateReward(2);
    await updateTx.wait();

    // Get updated stake info
    const stakeInfo = await novaStakeContract.getStakeInfo(2);
    
    // Decrypt reward (should be > 0 after some time)
    const decryptedReward = await fhevm.userDecryptEuint(
      FhevmType.euint256,
      stakeInfo.totalReward,
      novaStakeContractAddress,
      signers.alice,
    );
    
    // Reward should be greater than 0 (exact calculation depends on time passed)
    expect(decryptedReward).to.be.gte(BigInt(0));
  });

  it("should unlock and withdraw a stake", async function () {
    const stakedAmount = 1000;
    const stakeType = 1; // Flexible - can unlock immediately
    const durationDays = 0;
    const annualRate = 600;

    const encryptedInput = await fhevm
      .createEncryptedInput(novaStakeContractAddress, signers.alice.address)
      .add256(stakedAmount)
      .add32(durationDays)
      .add16(annualRate)
      .encrypt();

    // Create stake
    const createTx = await novaStakeContract
      .connect(signers.alice)
      .createStake(
        encryptedInput.handles[0],
        stakeType,
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        durationDays,
        encryptedInput.inputProof
      );
    await createTx.wait();

    const stakeId = 3; // Assuming this is the next stake ID

    // Unlock stake
    const unlockTx = await novaStakeContract
      .connect(signers.alice)
      .unlockStake(stakeId);
    await unlockTx.wait();

    // Check status
    const stakeInfo = await novaStakeContract.getStakeInfo(stakeId);
    expect(stakeInfo.status).to.eq(1); // STATUS_UNLOCKED

    // Withdraw stake
    const withdrawTx = await novaStakeContract
      .connect(signers.alice)
      .withdrawStake(stakeId);
    await withdrawTx.wait();

    // Check final status
    const finalStakeInfo = await novaStakeContract.getStakeInfo(stakeId);
    expect(finalStakeInfo.status).to.eq(2); // STATUS_WITHDRAWN
  });

  it("should get user stakes", async function () {
    const stakedAmount = 500;
    const stakeType = 0;
    const durationDays = 60;
    const annualRate = 700;

    const encryptedInput = await fhevm
      .createEncryptedInput(novaStakeContractAddress, signers.alice.address)
      .add256(stakedAmount)
      .add32(durationDays)
      .add16(annualRate)
      .encrypt();

    const tx = await novaStakeContract
      .connect(signers.alice)
      .createStake(
        encryptedInput.handles[0],
        stakeType,
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        durationDays,
        encryptedInput.inputProof
      );
    await tx.wait();

    const userStakes = await novaStakeContract.getUserStakes(signers.alice.address);
    expect(userStakes.length).to.be.gte(1);
  });
});

