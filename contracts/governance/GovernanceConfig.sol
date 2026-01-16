// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./GovernanceTypes.sol";
import "../utils/Errors.sol";

contract GovernanceConfig is AccessControl {
    bytes32 public constant GOVERNANCE_ROLE = keccak256("GOVERNANCE_ROLE");

    uint256 public constant MIN_STAKE_FOR_PROPOSAL = 1 ether;
    uint256 public constant BPS_DENOMINATOR = 10000;

    mapping(GovernanceTypes.ProposalType => GovernanceTypes.ProposalConfig)
        public proposalConfigs;

    event ConfigUpdated(GovernanceTypes.ProposalType indexed proposalType);

    constructor(address admin) {
        if (admin == address(0)) revert Errors.ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);

        proposalConfigs[
            GovernanceTypes.ProposalType.HIGH_CONVICTION
        ] = GovernanceTypes.ProposalConfig({
            quorumBps: 5000,
            approvalBps: 6700,
            timelockDelay: 3 days,
            minVotingDuration: 3 days,
            maxVotingDuration: 14 days
        });

        proposalConfigs[
            GovernanceTypes.ProposalType.EXPERIMENTAL
        ] = GovernanceTypes.ProposalConfig({
            quorumBps: 3000,
            approvalBps: 5100,
            timelockDelay: 2 days,
            minVotingDuration: 2 days,
            maxVotingDuration: 7 days
        });

        proposalConfigs[
            GovernanceTypes.ProposalType.OPERATIONAL
        ] = GovernanceTypes.ProposalConfig({
            quorumBps: 2000,
            approvalBps: 5100,
            timelockDelay: 1 days,
            minVotingDuration: 1 days,
            maxVotingDuration: 3 days
        });
    }

    function setProposalConfig(
        GovernanceTypes.ProposalType proposalType,
        uint256 quorumBps,
        uint256 approvalBps,
        uint256 timelockDelay,
        uint256 minVotingDuration,
        uint256 maxVotingDuration
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (quorumBps > BPS_DENOMINATOR || approvalBps > BPS_DENOMINATOR) {
            revert Errors.InvalidConfiguration();
        }
        if (minVotingDuration > maxVotingDuration) {
            revert Errors.InvalidConfiguration();
        }

        proposalConfigs[proposalType] = GovernanceTypes.ProposalConfig({
            quorumBps: quorumBps,
            approvalBps: approvalBps,
            timelockDelay: timelockDelay,
            minVotingDuration: minVotingDuration,
            maxVotingDuration: maxVotingDuration
        });

        emit ConfigUpdated(proposalType);
    }

    function getConfig(
        GovernanceTypes.ProposalType proposalType
    ) external view returns (GovernanceTypes.ProposalConfig memory) {
        return proposalConfigs[proposalType];
    }

    function getQuorumBps(
        GovernanceTypes.ProposalType proposalType
    ) external view returns (uint256) {
        return proposalConfigs[proposalType].quorumBps;
    }

    function getApprovalBps(
        GovernanceTypes.ProposalType proposalType
    ) external view returns (uint256) {
        return proposalConfigs[proposalType].approvalBps;
    }

    function getTimelockDelay(
        GovernanceTypes.ProposalType proposalType
    ) external view returns (uint256) {
        return proposalConfigs[proposalType].timelockDelay;
    }
}
