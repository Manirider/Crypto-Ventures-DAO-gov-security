// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

library GovernanceTypes {
    enum ProposalState {
        Pending,
        Active,
        Defeated,
        Queued,
        Executed,
        Cancelled,
        Expired
    }

    enum ProposalType {
        HIGH_CONVICTION,
        EXPERIMENTAL,
        OPERATIONAL
    }

    enum VoteType {
        Against,
        For,
        Abstain
    }

    struct Proposal {
        uint256 id;
        address proposer;
        address target;
        uint256 amount;
        string description;
        ProposalType proposalType;
        uint256 startTime;
        uint256 endTime;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        uint256 snapshotTotalPower;
        ProposalState state;
        bool executed;
        bool cancelled;
    }

    struct ProposalConfig {
        uint256 quorumBps;
        uint256 approvalBps;
        uint256 timelockDelay;
        uint256 minVotingDuration;
        uint256 maxVotingDuration;
    }

    struct VoteRecord {
        bool hasVoted;
        VoteType voteType;
        uint256 weight;
    }
}
