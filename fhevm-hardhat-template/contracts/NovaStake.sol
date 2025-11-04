// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint256, euint128, euint32, euint16, externalEuint256, externalEuint32, externalEuint16} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title NovaStake - Privacy-preserving staking platform
/// @author NovaStake Team
/// @notice A FHEVM-based staking platform where all staking data is encrypted on-chain
contract NovaStake is ZamaEthereumConfig {
    // Stake status enum
    uint8 public constant STATUS_ACTIVE = 0;
    uint8 public constant STATUS_UNLOCKED = 1;
    uint8 public constant STATUS_WITHDRAWN = 2;

    // Stake type enum
    uint8 public constant STAKE_TYPE_FIXED = 0;
    uint8 public constant STAKE_TYPE_FLEXIBLE = 1;
    uint8 public constant STAKE_TYPE_LOCKED = 2;

    /// @notice Stake structure
    struct Stake {
        uint256 id;
        address owner;
        euint256 stakedAmount;      // Encrypted staking amount
        euint32 durationDays;        // Encrypted staking duration (days)
        euint16 annualRate;          // Encrypted annual interest rate (basis points)
        euint256 unlockTime;         // Encrypted unlock timestamp (for display)
        uint256 unlockTimePlain;     // Plaintext unlock timestamp (for comparison)
        euint256 totalReward;        // Encrypted total reward
        uint8 stakeType;             // Stake type (0: fixed, 1: flexible, 2: locked)
        uint8 status;                // Status (0: active, 1: unlocked, 2: withdrawn)
        uint256 createdAt;           // Creation timestamp (plaintext)
        uint256 unlockedAt;          // Unlock timestamp (plaintext, 0 if not unlocked)
        uint256 withdrawnAt;         // Withdrawal timestamp (plaintext, 0 if not withdrawn)
    }

    /// @notice Reward history structure
    struct RewardHistory {
        uint256 timestamp;
        euint256 reward;
    }

    mapping(uint256 => Stake) public stakes;
    mapping(address => uint256[]) public userStakes;
    mapping(uint256 => RewardHistory[]) public rewardHistory;

    uint256 public nextStakeId;
    uint256 public totalStakes;
    euint128 private _totalStakedAmount;  // Encrypted total staked amount (using euint128 due to FHEVM limitations)
    euint256 private _totalStakedAmount256;  // Cached euint256 version, publicly decryptable
    euint16 private _averageAnnualRate;    // Encrypted average annual rate
    
    /// @notice Initialize state variables
    constructor() {
        // Initialize encrypted state variables with proper ACL
        _totalStakedAmount = FHE.asEuint128(0);
        FHE.allowThis(_totalStakedAmount);
        _totalStakedAmount256 = FHE.asEuint256(0);
        FHE.allowThis(_totalStakedAmount256);
        FHE.makePubliclyDecryptable(_totalStakedAmount256);
        _averageAnnualRate = FHE.asEuint16(0);
        FHE.allowThis(_averageAnnualRate);
        FHE.makePubliclyDecryptable(_averageAnnualRate);
    }

    // Events
    event StakeCreated(
        uint256 indexed stakeId,
        address indexed owner,
        uint256 timestamp,
        uint8 stakeType
    );

    event StakeUnlocked(
        uint256 indexed stakeId,
        address indexed owner,
        uint256 timestamp
    );

    event StakeWithdrawn(
        uint256 indexed stakeId,
        address indexed owner,
        uint256 timestamp,
        euint256 stakedAmount,
        euint256 totalReward
    );

    event RewardUpdated(
        uint256 indexed stakeId,
        uint256 timestamp,
        euint256 newReward
    );

    /// @notice Create a new stake
    /// @param stakedAmount Encrypted staking amount
    /// @param stakeType Stake type (0: fixed, 1: flexible, 2: locked)
    /// @param durationDays Encrypted staking duration in days (only for fixed/locked)
    /// @param annualRate Encrypted annual interest rate in basis points
    /// @param durationDaysPlain Plaintext duration in days (for unlock time calculation, only for fixed/locked)
    /// @param inputProof Input proof for encrypted values
    /// @return stakeId The ID of the created stake
    function createStake(
        externalEuint256 stakedAmount,
        uint8 stakeType,
        externalEuint32 durationDays,
        externalEuint16 annualRate,
        uint32 durationDaysPlain,
        bytes calldata inputProof
    ) external returns (uint256 stakeId) {
        require(stakeType <= STAKE_TYPE_LOCKED, "Invalid stake type");
        
        // Convert external encrypted values to internal
        // Note: FHE.fromExternal validates the proof and converts external to internal format
        euint256 encryptedAmount = FHE.fromExternal(stakedAmount, inputProof);
        euint32 encryptedDuration = FHE.fromExternal(durationDays, inputProof);
        euint16 encryptedRate = FHE.fromExternal(annualRate, inputProof);
        
        // Authorize the contract to use these encrypted values
        FHE.allowThis(encryptedAmount);
        FHE.allowThis(encryptedDuration);
        FHE.allowThis(encryptedRate);

        // For flexible staking, duration is not required
        if (stakeType == STAKE_TYPE_FLEXIBLE) {
            // Set duration to 0 for flexible staking
            encryptedDuration = FHE.asEuint32(0);
            // Re-authorize after reassignment
            FHE.allowThis(encryptedDuration);
        }

        stakeId = nextStakeId++;
        totalStakes++;

        uint256 startTime = block.timestamp;
        euint256 unlockTime = calculateUnlockTime(startTime, encryptedDuration);
        
        // Calculate plaintext unlock time for comparison
        // For flexible staking, unlockTimePlain is 0 (can unlock anytime)
        uint256 unlockTimePlain = 0;
        if (stakeType != STAKE_TYPE_FLEXIBLE) {
            unlockTimePlain = startTime + (uint256(durationDaysPlain) * 1 days);
        }

        Stake storage stake = stakes[stakeId];
        stake.id = stakeId;
        stake.owner = msg.sender;
        stake.stakedAmount = encryptedAmount;
        stake.durationDays = encryptedDuration;
        stake.annualRate = encryptedRate;
        stake.unlockTime = unlockTime;
        stake.unlockTimePlain = unlockTimePlain; // Will be set to 0 for now, frontend handles check
        // Initialize totalReward to 0 and authorize it
        stake.totalReward = FHE.asEuint256(0);
        FHE.allowThis(stake.totalReward);
        stake.stakeType = stakeType;
        stake.status = STATUS_ACTIVE;
        stake.createdAt = startTime;
        stake.unlockedAt = 0;
        stake.withdrawnAt = 0;

        // Update total staked amount
        // Convert euint256 to euint128 for storage
        euint128 encryptedAmount128 = FHE.asEuint128(encryptedAmount);
        // Authorize contract to use encryptedAmount128 and _totalStakedAmount for addition
        FHE.allowThis(encryptedAmount128);
        FHE.allowThis(_totalStakedAmount);
        // Perform addition
        _totalStakedAmount = FHE.add(_totalStakedAmount, encryptedAmount128);
        // Authorize the result
        FHE.allowThis(_totalStakedAmount);
        // Update the euint256 version and make it publicly decryptable
        _totalStakedAmount256 = FHE.asEuint256(_totalStakedAmount);
        FHE.allowThis(_totalStakedAmount256);
        FHE.makePubliclyDecryptable(_totalStakedAmount256);

        // Update average annual rate (simplified: weighted average)
        // averageAnnualRate = (averageAnnualRate * (totalStakes - 1) + annualRate) / totalStakes
        // Authorize encryptedRate before assignment
        FHE.allowThis(encryptedRate);
        if (totalStakes == 1) {
            // First stake
            _averageAnnualRate = encryptedRate;
        } else {
            // Simplified: just use the new rate (weighted average requires division which is complex)
            // For MVP, we'll use a simpler approach: update average when stakes are withdrawn
            // For now, keep the first rate or use a simple average
            FHE.allowThis(_averageAnnualRate);
            _averageAnnualRate = encryptedRate; // Simplified: use latest rate
        }
        // Authorize the result and make it publicly decryptable (aggregate statistics)
        FHE.allowThis(_averageAnnualRate);
        FHE.makePubliclyDecryptable(_averageAnnualRate);

        // Authorize access
        FHE.allowThis(stake.stakedAmount);
        FHE.allowThis(stake.totalReward);
        FHE.allowThis(stake.annualRate);
        FHE.allowThis(stake.unlockTime);
        FHE.allow(stake.stakedAmount, msg.sender);
        FHE.allow(stake.totalReward, msg.sender);
        FHE.allow(stake.annualRate, msg.sender);
        FHE.allow(stake.unlockTime, msg.sender);

        userStakes[msg.sender].push(stakeId);

        emit StakeCreated(stakeId, msg.sender, startTime, stakeType);
    }

    /// @notice Get stake information
    /// @param stakeId The stake ID
    /// @return stakedAmount Encrypted staking amount
    /// @return durationDays Encrypted duration in days
    /// @return annualRate Encrypted annual rate
    /// @return unlockTime Encrypted unlock timestamp
    /// @return totalReward Encrypted total reward
    /// @return stakeType Stake type
    /// @return status Stake status
    function getStakeInfo(uint256 stakeId) 
        external 
        returns (
            euint256 stakedAmount,
            euint32 durationDays,
            euint16 annualRate,
            euint256 unlockTime,
            euint256 totalReward,
            uint8 stakeType,
            uint8 status,
            uint256 createdAt,
            uint256 unlockedAt,
            uint256 withdrawnAt,
            uint256 unlockTimePlain
        )
    {
        Stake storage stake = stakes[stakeId];
        require(stake.owner != address(0), "Stake does not exist");
        
        // Only allow the owner to decrypt their own stake info
        require(stake.owner == msg.sender, "Only stake owner can decrypt");
        
        // Authorize all encrypted fields for the owner
        FHE.allowThis(stake.stakedAmount);
        FHE.allow(stake.stakedAmount, msg.sender);
        FHE.allowThis(stake.durationDays);
        FHE.allow(stake.durationDays, msg.sender);
        FHE.allowThis(stake.annualRate);
        FHE.allow(stake.annualRate, msg.sender);
        FHE.allowThis(stake.unlockTime);
        FHE.allow(stake.unlockTime, msg.sender);
        FHE.allowThis(stake.totalReward);
        FHE.allow(stake.totalReward, msg.sender);
        
        // Make all fields publicly decryptable for the owner
        // Note: This allows the owner to decrypt these values in future calls
        FHE.makePubliclyDecryptable(stake.stakedAmount);
        FHE.makePubliclyDecryptable(stake.durationDays);
        FHE.makePubliclyDecryptable(stake.annualRate);
        FHE.makePubliclyDecryptable(stake.unlockTime);
        FHE.makePubliclyDecryptable(stake.totalReward);
        
        return (
            stake.stakedAmount,
            stake.durationDays,
            stake.annualRate,
            stake.unlockTime,
            stake.totalReward,
            stake.stakeType,
            stake.status,
            stake.createdAt,
            stake.unlockedAt,
            stake.withdrawnAt,
            stake.unlockTimePlain
        );
    }

    /// @notice Get stake status
    /// @param stakeId The stake ID
    /// @return status The stake status
    function getStakeStatus(uint256 stakeId) 
        external 
        view 
        returns (uint8 status)
    {
        Stake storage stake = stakes[stakeId];
        require(stake.owner != address(0), "Stake does not exist");
        return stake.status;
    }

    /// @notice Calculate reward for a stake
    /// @param stakeId The stake ID
    /// @return totalReward Encrypted total reward
    function calculateReward(uint256 stakeId) 
        external 
        returns (euint256)
    {
        Stake storage stake = stakes[stakeId];
        require(stake.owner != address(0), "Stake does not exist");
        require(stake.status == STATUS_ACTIVE, "Stake is not active");
        
        return _calculateReward(stake);
    }

    /// @notice Internal function to calculate reward
    /// @param stake The stake to calculate reward for
    /// @return totalReward Encrypted total reward
    function _calculateReward(Stake storage stake) 
        internal 
        returns (euint256)
    {
        uint256 elapsedDays = (block.timestamp - stake.createdAt) / 1 days;
        
        // Convert stakedAmount to euint128 for calculations (FHEVM limitation)
        euint128 stakedAmount128 = FHE.asEuint128(stake.stakedAmount);
        
        // Calculate daily rate in basis points
        // annualRate is in basis points, so divide by 365 to get daily rate
        euint16 dailyRateBps = FHE.div(stake.annualRate, 365);
        
        // Calculate daily reward
        // dailyReward = stakedAmount * dailyRateBps / 10000
        // Convert dailyRateBps to euint128 for multiplication
        euint128 dailyRateBps128 = FHE.asEuint128(dailyRateBps);
        euint128 dailyReward128 = FHE.mul(stakedAmount128, dailyRateBps128);
        dailyReward128 = FHE.div(dailyReward128, 10000);
        
        // Calculate total reward
        // Convert elapsedDays to euint128
        uint128 elapsedDays128 = uint128(elapsedDays);
        euint128 totalReward128 = FHE.mul(dailyReward128, FHE.asEuint128(elapsedDays128));
        
        // Convert back to euint256 for return
        return FHE.asEuint256(totalReward128);
    }

    /// @notice Update reward for a stake
    /// @param stakeId The stake ID
    /// @return newReward Encrypted new reward
    function updateReward(uint256 stakeId) 
        external 
        returns (euint256)
    {
        Stake storage stake = stakes[stakeId];
        require(stake.owner != address(0), "Stake does not exist");
        require(stake.status == STATUS_ACTIVE, "Stake is not active");
        
        euint256 newReward = _calculateReward(stake);
        
        // Authorize the new reward for the owner
        FHE.allowThis(newReward);
        FHE.allow(newReward, stake.owner);
        FHE.makePubliclyDecryptable(newReward);
        
        stake.totalReward = newReward;
        
        // Re-authorize stake.totalReward after assignment
        FHE.allowThis(stake.totalReward);
        FHE.allow(stake.totalReward, stake.owner);
        
        // Record reward history
        rewardHistory[stakeId].push(RewardHistory({
            timestamp: block.timestamp,
            reward: newReward
        }));
        
        emit RewardUpdated(stakeId, block.timestamp, newReward);
        
        return newReward;
    }

    /// @notice Calculate unlock time
    /// @param startTime Start timestamp
    /// @param durationDays Encrypted duration in days
    /// @return unlockTime Encrypted unlock timestamp
    function calculateUnlockTime(
        uint256 startTime,
        euint32 durationDays
    ) internal returns (euint256) {
        // Authorize access to durationDays for FHE operations
        FHE.allowThis(durationDays);
        
        // Convert days to seconds (86400 seconds per day)
        // Convert durationDays to euint128 first
        euint128 durationDays128 = FHE.asEuint128(durationDays);
        FHE.allowThis(durationDays128);
        
        uint128 secondsPerDay = 86400;
        euint128 secondsPerDayEncrypted = FHE.asEuint128(secondsPerDay);
        FHE.allowThis(secondsPerDayEncrypted);
        
        euint128 durationSeconds128 = FHE.mul(durationDays128, secondsPerDayEncrypted);
        FHE.allowThis(durationSeconds128);
        
        // Unlock time = start time + duration seconds
        // Convert startTime to euint128
        uint128 startTime128 = uint128(startTime);
        euint128 startTimeEncrypted = FHE.asEuint128(startTime128);
        FHE.allowThis(startTimeEncrypted);
        
        euint128 unlockTime128 = FHE.add(startTimeEncrypted, durationSeconds128);
        FHE.allowThis(unlockTime128);
        
        // Convert back to euint256 for return
        euint256 unlockTime = FHE.asEuint256(unlockTime128);
        FHE.allowThis(unlockTime);
        return unlockTime;
    }

    /// @notice Check if stake can be unlocked
    /// @param stakeId The stake ID
    /// @return canUnlock Whether the stake can be unlocked
    function canUnlock(uint256 stakeId) 
        external 
        view 
        returns (bool)
    {
        Stake storage stake = stakes[stakeId];
        require(stake.owner != address(0), "Stake does not exist");
        
        if (stake.status != STATUS_ACTIVE) {
            return false;
        }
        
        if (stake.stakeType == STAKE_TYPE_FLEXIBLE) {
            // Flexible staking can be unlocked anytime
            return true;
        }
        
        // For fixed and locked staking, check if time has reached
        // Use plaintext unlockTime for comparison
        if (stake.unlockTimePlain == 0) {
            // unlockTimePlain not set (shouldn't happen for fixed/locked)
            return false;
        }
        
        return block.timestamp >= stake.unlockTimePlain;
    }

    /// @notice Unlock a stake
    /// @param stakeId The stake ID
    function unlockStake(uint256 stakeId) external {
        Stake storage stake = stakes[stakeId];
        require(stake.owner == msg.sender, "Not stake owner");
        require(stake.status == STATUS_ACTIVE, "Stake is not active");
        require(this.canUnlock(stakeId), "Cannot unlock yet");
        
        stake.status = STATUS_UNLOCKED;
        stake.unlockedAt = block.timestamp;
        
        emit StakeUnlocked(stakeId, msg.sender, block.timestamp);
    }

    /// @notice Withdraw a stake (both principal and rewards)
    /// @param stakeId The stake ID
    function withdrawStake(uint256 stakeId) external {
        Stake storage stake = stakes[stakeId];
        require(stake.owner == msg.sender, "Not stake owner");
        require(stake.status == STATUS_UNLOCKED, "Stake is not unlocked");
        
        // Update total staked amount
        euint128 stakedAmount128 = FHE.asEuint128(stake.stakedAmount);
        // Authorize for subtraction
        FHE.allowThis(stakedAmount128);
        FHE.allowThis(_totalStakedAmount);
        _totalStakedAmount = FHE.sub(_totalStakedAmount, stakedAmount128);
        FHE.allowThis(_totalStakedAmount);
        // Update the euint256 version and keep it publicly decryptable
        _totalStakedAmount256 = FHE.asEuint256(_totalStakedAmount);
        FHE.allowThis(_totalStakedAmount256);
        FHE.makePubliclyDecryptable(_totalStakedAmount256);
        
        stake.status = STATUS_WITHDRAWN;
        stake.withdrawnAt = block.timestamp;
        
        emit StakeWithdrawn(
            stakeId,
            msg.sender,
            block.timestamp,
            stake.stakedAmount,
            stake.totalReward
        );
    }

    /// @notice Get all stake IDs for a user
    /// @param user The user address
    /// @return stakeIds Array of stake IDs
    function getUserStakes(address user) 
        external 
        view 
        returns (uint256[] memory)
    {
        return userStakes[user];
    }

    /// @notice Get total staked amount
    /// @return totalAmount Encrypted total staked amount (as euint256)
    function getTotalStakedAmount() 
        external 
        returns (euint256)
    {
        // Convert to euint256 and authorize for caller
        // Note: This must be a transaction (not staticCall) for ACL to persist
        euint256 result = FHE.asEuint256(_totalStakedAmount);
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        // Also make it publicly decryptable for future calls
        FHE.makePubliclyDecryptable(result);
        return result;
    }

    /// @notice Get total number of stakers
    /// @return count Total number of unique stakers
    function getTotalStakers() 
        external 
        view 
        returns (uint256)
    {
        // This is a simplified version. In production, you might want to
        // track unique stakers separately
        return totalStakes;
    }

    /// @notice Get average stake amount
    /// @return averageAmount Encrypted average stake amount
    function getAverageStakeAmount() 
        external 
        returns (euint256)
    {
        if (totalStakes == 0) {
            euint256 zero = FHE.asEuint256(0);
            FHE.allowThis(zero);
            FHE.allow(zero, msg.sender);
            FHE.makePubliclyDecryptable(zero);
            return zero;
        }
        // Authorize access to _totalStakedAmount for division
        FHE.allowThis(_totalStakedAmount);
        // Convert totalStakes to uint128 for division
        // FHE.div requires plaintext divisor
        uint128 totalStakes128 = uint128(totalStakes);
        euint128 avg128 = FHE.div(_totalStakedAmount, totalStakes128);
        FHE.allowThis(avg128);
        euint256 result = FHE.asEuint256(avg128);
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        FHE.makePubliclyDecryptable(result);
        return result;
    }

    /// @notice Get average annual rate
    /// @return averageRate Encrypted average annual rate
    function getAverageAnnualRate() 
        external 
        returns (euint16)
    {
        // Authorize for caller and make publicly decryptable
        FHE.allowThis(_averageAnnualRate);
        FHE.allow(_averageAnnualRate, msg.sender);
        FHE.makePubliclyDecryptable(_averageAnnualRate);
        return _averageAnnualRate;
    }
}
