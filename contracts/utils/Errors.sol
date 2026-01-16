// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

library Errors {
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientStake();
    error InsufficientFunds();
    error TransferFailed();

    error ProposalNotFound();
    error ProposalNotActive();
    error ProposalNotQueued();
    error ProposalNotPending();
    error ProposalAlreadyExecuted();
    error ProposalAlreadyCancelled();
    error ProposalExpired();
    error InvalidProposalState();

    error VotingNotStarted();
    error VotingEnded();
    error AlreadyVoted();
    error NoVotingPower();
    error InvalidVoteType();

    error QuorumNotReached();
    error ApprovalThresholdNotMet();

    error SelfDelegation();
    error AlreadyDelegated();
    error NotDelegated();
    error DelegateHasVoted();

    error TimelockNotReady();
    error TimelockAlreadyQueued();
    error TimelockNotQueued();
    error TimelockExpired();

    error Unauthorized();
    error ContractPaused();
    error ReentrancyDetected();

    error InvalidConfiguration();
    error InvalidDuration();
    error BelowMinimumStake();
    error ExceedsBucketLimit();
}
