// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../governance/GovernanceTypes.sol";

interface IGovernance {
    event MemberJoined(address indexed member, uint256 stake);
    event MemberWithdrew(address indexed member, uint256 amount);
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        GovernanceTypes.ProposalType proposalType,
        address target,
        uint256 amount
    );
    event VoteCast(
        uint256 indexed proposalId,
        address indexed voter,
        GovernanceTypes.VoteType vote,
        uint256 weight
    );
    event ProposalQueued(uint256 indexed proposalId, uint256 executeAfter);
    event ProposalExecuted(uint256 indexed proposalId);
    event ProposalCancelled(uint256 indexed proposalId);
    event ProposalDefeated(uint256 indexed proposalId);

    function deposit() external payable;

    function withdraw(uint256 amount) external;

    function createProposal(
        address target,
        uint256 amount,
        GovernanceTypes.ProposalType proposalType,
        string calldata description,
        uint256 votingDuration
    ) external returns (uint256 proposalId);

    function castVote(
        uint256 proposalId,
        GovernanceTypes.VoteType vote
    ) external;

    function queueProposal(uint256 proposalId) external;

    function executeProposal(uint256 proposalId) external;

    function cancelProposal(uint256 proposalId) external;

    function getProposal(
        uint256 proposalId
    ) external view returns (GovernanceTypes.Proposal memory);

    function getProposalState(
        uint256 proposalId
    ) external view returns (GovernanceTypes.ProposalState);

    function getVotingPower(address account) external view returns (uint256);

    function getStake(address account) external view returns (uint256);

    function hasVoted(
        uint256 proposalId,
        address account
    ) external view returns (bool);

    function getVote(
        uint256 proposalId,
        address account
    ) external view returns (GovernanceTypes.VoteType);
}
