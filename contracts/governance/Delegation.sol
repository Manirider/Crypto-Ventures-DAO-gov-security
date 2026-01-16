// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../interfaces/IDelegation.sol";
import "../utils/Errors.sol";
import "./VotingLogic.sol";

abstract contract Delegation is IDelegation, VotingLogic {
    mapping(address => address) internal _delegatee;
    mapping(address => uint256) internal _delegatedPower;
    mapping(address => mapping(uint256 => bool))
        internal _hasDelegatedForProposal;

    function delegate(address to) external virtual {
        if (to == msg.sender) revert Errors.SelfDelegation();
        if (to == address(0)) revert Errors.ZeroAddress();
        if (_delegatee[msg.sender] != address(0))
            revert Errors.AlreadyDelegated();

        uint256 power = _votingPower(msg.sender);
        if (power == 0) revert Errors.NoVotingPower();

        _delegatee[msg.sender] = to;
        _delegatedPower[to] += power;

        emit Delegated(msg.sender, to, power);
    }

    function revokeDelegation() external virtual {
        address currentDelegatee = _delegatee[msg.sender];
        if (currentDelegatee == address(0)) revert Errors.NotDelegated();

        uint256 power = _votingPower(msg.sender);

        _delegatedPower[currentDelegatee] -= power;
        _delegatee[msg.sender] = address(0);

        emit DelegationRevoked(msg.sender, currentDelegatee);
    }

    function _updateDelegatedPower(address delegator) internal {
        address currentDelegatee = _delegatee[delegator];
        if (currentDelegatee != address(0)) {
            uint256 newPower = _votingPower(delegator);
            uint256 oldPower = _delegatedPower[currentDelegatee];

            if (newPower != oldPower) {
                _delegatedPower[currentDelegatee] = newPower;
            }
        }
    }

    function _markDelegatedForProposal(
        address delegator,
        uint256 proposalId
    ) internal {
        _hasDelegatedForProposal[delegator][proposalId] = true;
    }

    function _hasDelegated(address account) internal view returns (bool) {
        return _delegatee[account] != address(0);
    }

    function getDelegatee(address account) external view returns (address) {
        return _delegatee[account];
    }

    function getDelegatedPower(address account) public view returns (uint256) {
        return _delegatedPower[account];
    }

    function getVotingPower(
        address account
    ) external view virtual override returns (uint256) {
        return _totalVotingPower(account, _delegatedPower[account]);
    }
}
