// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../utils/Math.sol";
import "../utils/Errors.sol";

abstract contract VotingLogic {
    using Math for uint256;

    uint256 public constant MAX_VOTING_POWER_BPS = 1000;

    mapping(address => uint256) internal _stakes;
    uint256 internal _totalStaked;

    event StakeDeposited(
        address indexed account,
        uint256 amount,
        uint256 newTotal
    );
    event StakeWithdrawn(
        address indexed account,
        uint256 amount,
        uint256 remaining
    );

    function _depositStake(address account, uint256 amount) internal virtual {
        if (amount == 0) revert Errors.ZeroAmount();

        _stakes[account] += amount;
        _totalStaked += amount;

        emit StakeDeposited(account, amount, _stakes[account]);
    }

    function _withdrawStake(address account, uint256 amount) internal virtual {
        if (amount == 0) revert Errors.ZeroAmount();
        if (_stakes[account] < amount) revert Errors.InsufficientStake();

        _stakes[account] -= amount;
        _totalStaked -= amount;

        emit StakeWithdrawn(account, amount, _stakes[account]);
    }

    function _votingPower(address account) internal view returns (uint256) {
        uint256 stake = _stakes[account];
        if (stake == 0) return 0;

        uint256 sqrtPower = stake.sqrt();

        if (_totalStaked > 0) {
            uint256 maxPower = (_totalStaked * MAX_VOTING_POWER_BPS) / 10000;
            if (sqrtPower > maxPower) {
                sqrtPower = maxPower;
            }
        }

        return sqrtPower;
    }

    function _totalVotingPower(
        address account,
        uint256 delegatedPower
    ) internal view returns (uint256) {
        return _votingPower(account) + delegatedPower;
    }

    function _calculateTotalVotingSupply() internal view returns (uint256) {
        return _totalStaked.sqrt();
    }

    function getStake(address account) external view virtual returns (uint256) {
        return _stakes[account];
    }

    function getTotalStaked() public view returns (uint256) {
        return _totalStaked;
    }

    function getVotingPower(
        address account
    ) external view virtual returns (uint256) {
        return _votingPower(account);
    }
}
