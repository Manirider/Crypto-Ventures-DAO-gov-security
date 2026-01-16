// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../governance/GovernanceTypes.sol";

interface IVoting {
    function castVote(
        uint256 proposalId,
        GovernanceTypes.VoteType vote
    ) external;

    function getVotingPower(address account) external view returns (uint256);

    function getTotalVotingPower() external view returns (uint256);

    function hasVoted(
        uint256 proposalId,
        address account
    ) external view returns (bool);
}
