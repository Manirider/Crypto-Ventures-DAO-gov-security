// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./GovernanceTypes.sol";
import "./GovernanceConfig.sol";
import "./ProposalManager.sol";
import "./Delegation.sol";
import "../access/Roles.sol";
import "../timelock/TimelockController.sol";
import "../treasury/TreasuryVault.sol";
import "../interfaces/IGovernance.sol";
import "../interfaces/ITreasury.sol";
import "../utils/Errors.sol";
import "../utils/SafeTransfer.sol";

contract GovernanceCore is
    IGovernance,
    ProposalManager,
    Delegation,
    Roles,
    ReentrancyGuard,
    Pausable
{
    using SafeTransfer for address;

    GovernanceConfig public immutable config;
    TimelockController public immutable timelock;
    TreasuryVault public immutable treasury;

    uint256 public constant BPS_DENOMINATOR = 10000;

    constructor(
        address admin,
        address _config,
        address _timelock,
        address payable _treasury
    ) Roles(admin) {
        if (
            _config == address(0) ||
            _timelock == address(0) ||
            _treasury == address(0)
        ) {
            revert Errors.ZeroAddress();
        }

        config = GovernanceConfig(_config);
        timelock = TimelockController(_timelock);
        treasury = TreasuryVault(_treasury);
    }

    receive() external payable {
        _depositStake(msg.sender, msg.value);
        emit MemberJoined(msg.sender, msg.value);
    }

    function deposit() external payable nonReentrant whenNotPaused {
        if (msg.value == 0) revert Errors.ZeroAmount();

        _depositStake(msg.sender, msg.value);
        emit MemberJoined(msg.sender, _stakes[msg.sender]);
    }

    function withdraw(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert Errors.ZeroAmount();
        if (_stakes[msg.sender] < amount) revert Errors.InsufficientStake();

        if (_delegatee[msg.sender] != address(0)) {
            revert Errors.AlreadyDelegated();
        }

        _withdrawStake(msg.sender, amount);
        msg.sender.safeTransferETH(amount);

        emit MemberWithdrew(msg.sender, amount);
    }

    function createProposal(
        address target,
        uint256 amount,
        GovernanceTypes.ProposalType proposalType,
        string calldata description,
        uint256 votingDuration
    ) external whenNotPaused returns (uint256 proposalId) {
        if (target == address(0)) revert Errors.ZeroAddress();
        if (amount == 0) revert Errors.ZeroAmount();
        if (_stakes[msg.sender] < config.MIN_STAKE_FOR_PROPOSAL()) {
            revert Errors.BelowMinimumStake();
        }

        GovernanceTypes.ProposalConfig memory cfg = config.getConfig(
            proposalType
        );

        if (
            votingDuration < cfg.minVotingDuration ||
            votingDuration > cfg.maxVotingDuration
        ) {
            revert Errors.InvalidDuration();
        }

        uint256 snapshotPower = _calculateTotalVotingSupply();

        proposalId = _createProposal(
            msg.sender,
            target,
            amount,
            proposalType,
            description,
            votingDuration,
            snapshotPower
        );

        emit ProposalCreated(
            proposalId,
            msg.sender,
            proposalType,
            target,
            amount
        );
    }

    function castVote(
        uint256 proposalId,
        GovernanceTypes.VoteType vote
    ) external whenNotPaused {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();
        if (proposal.state != GovernanceTypes.ProposalState.Active)
            revert Errors.ProposalNotActive();
        if (block.timestamp < proposal.startTime)
            revert Errors.VotingNotStarted();
        if (block.timestamp > proposal.endTime) revert Errors.VotingEnded();
        if (_hasVoted(proposalId, msg.sender)) revert Errors.AlreadyVoted();

        if (_hasDelegated(msg.sender)) revert Errors.AlreadyDelegated();

        uint256 power = _totalVotingPower(
            msg.sender,
            _delegatedPower[msg.sender]
        );
        if (power == 0) revert Errors.NoVotingPower();

        _recordVote(proposalId, msg.sender, vote, power);

        emit VoteCast(proposalId, msg.sender, vote, power);
    }

    function queueProposal(uint256 proposalId) external whenNotPaused {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();
        if (proposal.state != GovernanceTypes.ProposalState.Active)
            revert Errors.ProposalNotActive();
        if (block.timestamp <= proposal.endTime)
            revert Errors.VotingNotStarted();

        GovernanceTypes.ProposalConfig memory cfg = config.getConfig(
            proposal.proposalType
        );

        uint256 totalVotes = proposal.forVotes +
            proposal.againstVotes +
            proposal.abstainVotes;
        uint256 quorumRequired = (proposal.snapshotTotalPower * cfg.quorumBps) /
            BPS_DENOMINATOR;

        if (totalVotes < quorumRequired) {
            _setProposalState(
                proposalId,
                GovernanceTypes.ProposalState.Defeated
            );
            emit ProposalDefeated(proposalId);
            return;
        }

        uint256 approvalRequired = (totalVotes * cfg.approvalBps) /
            BPS_DENOMINATOR;

        if (proposal.forVotes < approvalRequired) {
            _setProposalState(
                proposalId,
                GovernanceTypes.ProposalState.Defeated
            );
            emit ProposalDefeated(proposalId);
            return;
        }

        _setProposalState(proposalId, GovernanceTypes.ProposalState.Queued);
        timelock.queue(proposalId, cfg.timelockDelay);

        emit ProposalQueued(proposalId, block.timestamp + cfg.timelockDelay);
    }

    function executeProposal(
        uint256 proposalId
    ) external onlyRole(EXECUTOR_ROLE) nonReentrant whenNotPaused {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();
        if (proposal.state != GovernanceTypes.ProposalState.Queued)
            revert Errors.ProposalNotQueued();
        if (proposal.executed) revert Errors.ProposalAlreadyExecuted();
        if (!timelock.isReady(proposalId)) revert Errors.TimelockNotReady();

        timelock.execute(proposalId);

        ITreasury.Bucket bucket = _getBucketForProposalType(
            proposal.proposalType
        );
        treasury.transfer(proposal.target, proposal.amount, bucket);

        _markExecuted(proposalId);

        emit ProposalExecuted(proposalId);
    }

    function cancelProposal(
        uint256 proposalId
    ) external onlyRole(GUARDIAN_ROLE) {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();
        if (proposal.executed) revert Errors.ProposalAlreadyExecuted();
        if (proposal.cancelled) revert Errors.ProposalAlreadyCancelled();

        if (proposal.state == GovernanceTypes.ProposalState.Queued) {
            timelock.cancel(proposalId);
        }

        _markCancelled(proposalId);

        emit ProposalCancelled(proposalId);
    }

    function finalizeExpiredProposal(uint256 proposalId) external {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();
        if (proposal.state != GovernanceTypes.ProposalState.Active)
            revert Errors.InvalidProposalState();
        if (block.timestamp <= proposal.endTime)
            revert Errors.VotingNotStarted();

        uint256 totalVotes = proposal.forVotes +
            proposal.againstVotes +
            proposal.abstainVotes;

        if (totalVotes == 0) {
            _setProposalState(
                proposalId,
                GovernanceTypes.ProposalState.Expired
            );
            return;
        }

        GovernanceTypes.ProposalConfig memory cfg = config.getConfig(
            proposal.proposalType
        );
        uint256 quorumRequired = (proposal.snapshotTotalPower * cfg.quorumBps) /
            BPS_DENOMINATOR;

        if (totalVotes < quorumRequired) {
            _setProposalState(
                proposalId,
                GovernanceTypes.ProposalState.Defeated
            );
            emit ProposalDefeated(proposalId);
        }
    }

    function pause() external onlyRole(GUARDIAN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(GUARDIAN_ROLE) {
        _unpause();
    }

    function getProposal(
        uint256 proposalId
    ) external view returns (GovernanceTypes.Proposal memory) {
        return _proposals[proposalId];
    }

    function getProposalState(
        uint256 proposalId
    ) external view returns (GovernanceTypes.ProposalState) {
        GovernanceTypes.Proposal storage proposal = _proposals[proposalId];

        if (proposal.id == 0) revert Errors.ProposalNotFound();

        if (
            proposal.state == GovernanceTypes.ProposalState.Active &&
            block.timestamp > proposal.endTime
        ) {
            return GovernanceTypes.ProposalState.Pending;
        }

        return proposal.state;
    }

    function hasVoted(
        uint256 proposalId,
        address account
    ) external view returns (bool) {
        return _hasVoted(proposalId, account);
    }

    function getVote(
        uint256 proposalId,
        address account
    ) external view returns (GovernanceTypes.VoteType) {
        GovernanceTypes.VoteRecord memory record = _getVoteRecord(
            proposalId,
            account
        );
        if (!record.hasVoted) revert Errors.AlreadyVoted();
        return record.voteType;
    }

    function getVoteWeight(
        uint256 proposalId,
        address account
    ) external view returns (uint256) {
        return _getVoteRecord(proposalId, account).weight;
    }

    function _getBucketForProposalType(
        GovernanceTypes.ProposalType pType
    ) internal pure returns (ITreasury.Bucket) {
        if (pType == GovernanceTypes.ProposalType.HIGH_CONVICTION) {
            return ITreasury.Bucket.HIGH_CONVICTION;
        } else if (pType == GovernanceTypes.ProposalType.EXPERIMENTAL) {
            return ITreasury.Bucket.EXPERIMENTAL;
        } else {
            return ITreasury.Bucket.OPERATIONAL;
        }
    }

    function getStake(
        address account
    ) external view override(IGovernance, VotingLogic) returns (uint256) {
        return _stakes[account];
    }

    function getVotingPower(
        address account
    ) external view override(Delegation, IGovernance) returns (uint256) {
        return _totalVotingPower(account, _delegatedPower[account]);
    }
}
