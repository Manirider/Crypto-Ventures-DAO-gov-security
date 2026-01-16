// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./Errors.sol";

library SafeTransfer {
    function safeTransferETH(address to, uint256 amount) internal {
        if (to == address(0)) revert Errors.ZeroAddress();
        if (amount == 0) revert Errors.ZeroAmount();

        (bool success, ) = to.call{value: amount}("");
        if (!success) revert Errors.TransferFailed();
    }
}
