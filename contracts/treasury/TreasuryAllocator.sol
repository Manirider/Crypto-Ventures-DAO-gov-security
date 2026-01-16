// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./TreasuryVault.sol";
import "../interfaces/ITreasury.sol";

contract TreasuryAllocator {
    TreasuryVault public immutable treasury;

    uint256 public constant HIGH_CONVICTION_SHARE = 50;
    uint256 public constant EXPERIMENTAL_SHARE = 30;
    uint256 public constant OPERATIONAL_SHARE = 20;

    constructor(address _treasury) {
        treasury = TreasuryVault(payable(_treasury));
    }

    function allocateDeposit() external payable {
        if (msg.value == 0) revert();

        uint256 highConviction = (msg.value * HIGH_CONVICTION_SHARE) / 100;
        uint256 experimental = (msg.value * EXPERIMENTAL_SHARE) / 100;
        uint256 operational = msg.value - highConviction - experimental;

        if (highConviction > 0) {
            treasury.deposit{value: highConviction}(
                ITreasury.Bucket.HIGH_CONVICTION
            );
        }
        if (experimental > 0) {
            treasury.deposit{value: experimental}(
                ITreasury.Bucket.EXPERIMENTAL
            );
        }
        if (operational > 0) {
            treasury.deposit{value: operational}(ITreasury.Bucket.OPERATIONAL);
        }
    }
}
