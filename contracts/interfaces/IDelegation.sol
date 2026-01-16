// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IDelegation {
    event Delegated(
        address indexed delegator,
        address indexed delegatee,
        uint256 power
    );
    event DelegationRevoked(
        address indexed delegator,
        address indexed previousDelegatee
    );

    function delegate(address to) external;

    function revokeDelegation() external;

    function getDelegatee(address account) external view returns (address);

    function getDelegatedPower(address account) external view returns (uint256);
}
