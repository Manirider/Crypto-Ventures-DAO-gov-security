// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ITreasury {
    enum Bucket {
        HIGH_CONVICTION,
        EXPERIMENTAL,
        OPERATIONAL
    }

    event FundsDeposited(address indexed from, uint256 amount, Bucket bucket);
    event FundsTransferred(address indexed to, uint256 amount, Bucket bucket);
    event AllocationUpdated(Bucket bucket, uint256 newLimit);

    function deposit(Bucket bucket) external payable;

    function transfer(address to, uint256 amount, Bucket bucket) external;

    function getBalance(Bucket bucket) external view returns (uint256);

    function getTotalBalance() external view returns (uint256);

    function getAllocationLimit(Bucket bucket) external view returns (uint256);
}
