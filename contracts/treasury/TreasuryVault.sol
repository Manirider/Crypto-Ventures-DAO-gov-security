// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "../interfaces/ITreasury.sol";
import "../utils/Errors.sol";
import "../utils/SafeTransfer.sol";
import "./TreasuryTypes.sol";

contract TreasuryVault is ITreasury, AccessControl, ReentrancyGuard, Pausable {
    using SafeTransfer for address;

    bytes32 public constant GOVERNANCE_ROLE = keccak256("GOVERNANCE_ROLE");
    bytes32 public constant GUARDIAN_ROLE = keccak256("GUARDIAN_ROLE");
    bytes32 public constant TREASURER_ROLE = keccak256("TREASURER_ROLE");

    mapping(Bucket => uint256) public balances;
    mapping(Bucket => TreasuryTypes.BucketConfig) public bucketConfigs;

    constructor(address admin) {
        if (admin == address(0)) revert Errors.ZeroAddress();

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(GUARDIAN_ROLE, admin);
        _grantRole(TREASURER_ROLE, admin);

        bucketConfigs[Bucket.HIGH_CONVICTION] = TreasuryTypes.BucketConfig({
            allocationLimit: 1000 ether,
            minApprovalAmount: 10 ether,
            active: true
        });

        bucketConfigs[Bucket.EXPERIMENTAL] = TreasuryTypes.BucketConfig({
            allocationLimit: 500 ether,
            minApprovalAmount: 5 ether,
            active: true
        });

        bucketConfigs[Bucket.OPERATIONAL] = TreasuryTypes.BucketConfig({
            allocationLimit: 100 ether,
            minApprovalAmount: 0.1 ether,
            active: true
        });
    }

    receive() external payable {
        balances[Bucket.OPERATIONAL] += msg.value;
        emit FundsDeposited(msg.sender, msg.value, Bucket.OPERATIONAL);
    }

    function deposit(Bucket bucket) external payable whenNotPaused {
        if (msg.value == 0) revert Errors.ZeroAmount();
        if (!bucketConfigs[bucket].active) revert Errors.InvalidConfiguration();

        uint256 newBalance = balances[bucket] + msg.value;
        if (newBalance > bucketConfigs[bucket].allocationLimit) {
            revert Errors.ExceedsBucketLimit();
        }

        balances[bucket] = newBalance;
        emit FundsDeposited(msg.sender, msg.value, bucket);
    }

    function transfer(
        address to,
        uint256 amount,
        Bucket bucket
    ) external onlyRole(GOVERNANCE_ROLE) nonReentrant whenNotPaused {
        if (to == address(0)) revert Errors.ZeroAddress();
        if (amount == 0) revert Errors.ZeroAmount();
        if (balances[bucket] < amount) revert Errors.InsufficientFunds();

        balances[bucket] -= amount;
        to.safeTransferETH(amount);

        emit FundsTransferred(to, amount, bucket);
    }

    function setGovernance(
        address governance
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (governance == address(0)) revert Errors.ZeroAddress();
        _grantRole(GOVERNANCE_ROLE, governance);
    }

    function setBucketConfig(
        Bucket bucket,
        uint256 allocationLimit,
        uint256 minApprovalAmount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        bucketConfigs[bucket] = TreasuryTypes.BucketConfig({
            allocationLimit: allocationLimit,
            minApprovalAmount: minApprovalAmount,
            active: true
        });
        emit AllocationUpdated(bucket, allocationLimit);
    }

    function pause() external onlyRole(GUARDIAN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(GUARDIAN_ROLE) {
        _unpause();
    }

    function getBalance(Bucket bucket) external view returns (uint256) {
        return balances[bucket];
    }

    function getTotalBalance() external view returns (uint256) {
        return
            balances[Bucket.HIGH_CONVICTION] +
            balances[Bucket.EXPERIMENTAL] +
            balances[Bucket.OPERATIONAL];
    }

    function getAllocationLimit(Bucket bucket) external view returns (uint256) {
        return bucketConfigs[bucket].allocationLimit;
    }

    function getMinApprovalAmount(
        Bucket bucket
    ) external view returns (uint256) {
        return bucketConfigs[bucket].minApprovalAmount;
    }
}
