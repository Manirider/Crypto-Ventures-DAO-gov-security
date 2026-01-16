// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ITimelock {
    event OperationQueued(
        bytes32 indexed operationId,
        uint256 proposalId,
        uint256 executeAfter
    );
    event OperationExecuted(bytes32 indexed operationId, uint256 proposalId);
    event OperationCancelled(bytes32 indexed operationId, uint256 proposalId);

    function queue(
        uint256 proposalId,
        uint256 delay
    ) external returns (bytes32 operationId);

    function execute(uint256 proposalId) external;

    function cancel(uint256 proposalId) external;

    function isReady(uint256 proposalId) external view returns (bool);

    function isQueued(uint256 proposalId) external view returns (bool);

    function getExecuteTime(uint256 proposalId) external view returns (uint256);
}
