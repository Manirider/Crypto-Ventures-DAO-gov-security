// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/ITimelock.sol";
import "../utils/Errors.sol";

contract TimelockController is ITimelock, AccessControl, ReentrancyGuard {
    bytes32 public constant GOVERNANCE_ROLE = keccak256("GOVERNANCE_ROLE");
    bytes32 public constant GUARDIAN_ROLE = keccak256("GUARDIAN_ROLE");

    uint256 public constant MIN_DELAY = 1 days;
    uint256 public constant MAX_DELAY = 30 days;
    uint256 public constant GRACE_PERIOD = 14 days;

    struct Operation {
        uint256 proposalId;
        uint256 executeAfter;
        bool executed;
        bool cancelled;
    }

    mapping(bytes32 => Operation) public operations;
    mapping(uint256 => bytes32) public proposalToOperation;

    constructor(address admin, address governance) {
        if (admin == address(0) || governance == address(0))
            revert Errors.ZeroAddress();

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(GUARDIAN_ROLE, admin);
        _grantRole(GOVERNANCE_ROLE, governance);
    }

    function queue(
        uint256 proposalId,
        uint256 delay
    ) external onlyRole(GOVERNANCE_ROLE) returns (bytes32 operationId) {
        if (delay < MIN_DELAY || delay > MAX_DELAY)
            revert Errors.InvalidDuration();

        operationId = _hashOperation(proposalId, block.timestamp);

        if (proposalToOperation[proposalId] != bytes32(0)) {
            Operation storage existing = operations[
                proposalToOperation[proposalId]
            ];
            if (!existing.executed && !existing.cancelled) {
                revert Errors.TimelockAlreadyQueued();
            }
        }

        uint256 executeAfter = block.timestamp + delay;

        operations[operationId] = Operation({
            proposalId: proposalId,
            executeAfter: executeAfter,
            executed: false,
            cancelled: false
        });

        proposalToOperation[proposalId] = operationId;

        emit OperationQueued(operationId, proposalId, executeAfter);
    }

    function execute(
        uint256 proposalId
    ) external onlyRole(GOVERNANCE_ROLE) nonReentrant {
        bytes32 operationId = proposalToOperation[proposalId];
        if (operationId == bytes32(0)) revert Errors.TimelockNotQueued();

        Operation storage op = operations[operationId];

        if (op.executed) revert Errors.ProposalAlreadyExecuted();
        if (op.cancelled) revert Errors.ProposalAlreadyCancelled();
        if (block.timestamp < op.executeAfter) revert Errors.TimelockNotReady();
        if (block.timestamp > op.executeAfter + GRACE_PERIOD)
            revert Errors.TimelockExpired();

        op.executed = true;

        emit OperationExecuted(operationId, proposalId);
    }

    function cancel(uint256 proposalId) external onlyRole(GUARDIAN_ROLE) {
        bytes32 operationId = proposalToOperation[proposalId];
        if (operationId == bytes32(0)) revert Errors.TimelockNotQueued();

        Operation storage op = operations[operationId];

        if (op.executed) revert Errors.ProposalAlreadyExecuted();
        if (op.cancelled) revert Errors.ProposalAlreadyCancelled();

        op.cancelled = true;

        emit OperationCancelled(operationId, proposalId);
    }

    function isReady(uint256 proposalId) external view returns (bool) {
        bytes32 operationId = proposalToOperation[proposalId];
        if (operationId == bytes32(0)) return false;

        Operation storage op = operations[operationId];

        return
            !op.executed &&
            !op.cancelled &&
            block.timestamp >= op.executeAfter &&
            block.timestamp <= op.executeAfter + GRACE_PERIOD;
    }

    function isQueued(uint256 proposalId) external view returns (bool) {
        bytes32 operationId = proposalToOperation[proposalId];
        if (operationId == bytes32(0)) return false;

        Operation storage op = operations[operationId];
        return !op.executed && !op.cancelled;
    }

    function getExecuteTime(
        uint256 proposalId
    ) external view returns (uint256) {
        bytes32 operationId = proposalToOperation[proposalId];
        if (operationId == bytes32(0)) return 0;
        return operations[operationId].executeAfter;
    }

    function setGovernance(
        address governance
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (governance == address(0)) revert Errors.ZeroAddress();
        _grantRole(GOVERNANCE_ROLE, governance);
    }

    function _hashOperation(
        uint256 proposalId,
        uint256 timestamp
    ) internal pure returns (bytes32) {
        return keccak256(abi.encode(proposalId, timestamp));
    }
}
