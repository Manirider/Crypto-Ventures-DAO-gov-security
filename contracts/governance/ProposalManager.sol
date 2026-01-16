// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./GovernanceTypes.sol";
import "../utils/Errors.sol";

abstract contract ProposalManager {
    uint256 public proposalCount;

    mapping(uint256 => GovernanceTypes.Proposal) internal _proposals;
    mapping(uint256 => mapping(address => GovernanceTypes.VoteRecord))
        internal _voteRecords;
    mapping(uint256 => address[]) internal _proposalVoters;

    function _createProposal(
        address proposer,
        address target,
        uint256 amount,
        GovernanceTypes.ProposalType proposalType,
        string memory description,
        uint256 votingDuration,
        uint256 snapshotPower
    ) internal returns (uint256) {
        proposalCount++;

        _proposals[proposalCount] = GovernanceTypes.Proposal({
            id: proposalCount,
            proposer: proposer,
            target: target,
            amount: amount,
            description: description,
            proposalType: proposalType,
            startTime: block.timestamp,
            endTime: block.timestamp + votingDuration,
            forVotes: 0,
            againstVotes: 0,
            abstainVotes: 0,
            snapshotTotalPower: snapshotPower,
            state: GovernanceTypes.ProposalState.Active,
            executed: false,
            cancelled: false
        });

        return proposalCount;
    }

    function _recordVote(
        uint256 proposalId,
        address voter,
        GovernanceTypes.VoteType voteType,
        uint256 weight
    ) internal {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (voteType == GovernanceTypes.VoteType.For) {
            proposal.forVotes += weight;
        } else if (voteType == GovernanceTypes.VoteType.Against) {
            proposal.againstVotes += weight;
        } else {
            proposal.abstainVotes += weight;
        }

        _voteRecords[proposalId][voter] = GovernanceTypes.VoteRecord({
            hasVoted: true,
            voteType: voteType,
            weight: weight
        });

        _proposalVoters[proposalId].push(voter);
    }

    function _setProposalState(
        uint256 proposalId,
        GovernanceTypes.ProposalState newState
    ) internal {
        _proposals[proposalId].state = newState;
    }

    function _markExecuted(uint256 proposalId) internal {
        _proposals[proposalId].executed = true;
        _proposals[proposalId].state = GovernanceTypes.ProposalState.Executed;
    }

    function _markCancelled(uint256 proposalId) internal {
        _proposals[proposalId].cancelled = true;
        _proposals[proposalId].state = GovernanceTypes.ProposalState.Cancelled;
    }

    function _hasVoted(
        uint256 proposalId,
        address account
    ) internal view returns (bool) {
        return _voteRecords[proposalId][account].hasVoted;
    }

    function _getVoteRecord(
        uint256 proposalId,
        address account
    ) internal view returns (GovernanceTypes.VoteRecord memory) {
        return _voteRecords[proposalId][account];
    }

    function _getProposal(
        uint256 proposalId
    ) internal view returns (GovernanceTypes.Proposal storage) {
        return _proposals[proposalId];
    }

    function getProposalVoters(
        uint256 proposalId
    ) external view returns (address[] memory) {
        return _proposalVoters[proposalId];
    }

    function getProposalVoteCount(
        uint256 proposalId
    ) external view returns (uint256) {
        return _proposalVoters[proposalId].length;
    }
}
