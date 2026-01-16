// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

library TreasuryTypes {
    struct BucketConfig {
        uint256 allocationLimit;
        uint256 minApprovalAmount;
        bool active;
    }
}
