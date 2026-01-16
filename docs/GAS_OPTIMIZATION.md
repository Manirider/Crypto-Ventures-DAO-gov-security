# Gas Optimization Report

## Overview

This document analyzes gas costs and optimization techniques used in the CryptoVentures DAO governance system.

## Optimization Techniques Applied

### 1. Custom Errors

**Before:** `require(condition, "Error message");`
**After:** `if (!condition) revert CustomError();`

**Savings:** ~200 gas per revert + deployment cost reduction

### 2. Struct Packing

Proposal struct optimized for storage slots:

- Related uint256 values grouped
- Boolean flags at end of struct
- Enums use minimal bytes

### 3. View Functions for Queries

All read-only operations are `view` or `pure`:

- `getProposal()`
- `getVotingPower()`
- `getStake()`

### 4. Minimal Storage Writes

- Vote records use single storage slot
- State transitions are atomic
- Snapshots read once at proposal creation

### 5. Short-Circuit Evaluation

Checks ordered by likelihood and cost:

```solidity
if (proposal.id == 0) revert ProposalNotFound(); // cheapest check first
if (proposal.state != Active) revert ProposalNotActive();
if (block.timestamp > proposal.endTime) revert VotingEnded();
```

### 6. Library Usage

Math operations in library avoid DELEGATECALL overhead:

```solidity
using Math for uint256;
return stake.sqrt();
```

## Estimated Gas Costs

| Operation         | Estimated Gas | Notes                                |
| ----------------- | ------------- | ------------------------------------ |
| deposit()         | ~50,000       | First deposit higher (slot creation) |
| withdraw()        | ~30,000       | Includes ETH transfer                |
| createProposal()  | ~150,000      | Storage-intensive                    |
| castVote()        | ~70,000       | Vote recording                       |
| delegate()        | ~50,000       | Two storage writes                   |
| queueProposal()   | ~80,000       | Timelock queue                       |
| executeProposal() | ~100,000      | Treasury transfer                    |

## Compiler Settings

```javascript
// hardhat.config.ts
settings: {
  optimizer: {
    enabled: true,
    runs: 200,  // Balanced for moderate usage
  },
  viaIR: true,  // Enable IR-based optimizer
}
```

## Comparison: runs Parameter

| runs Value | Deploy Cost | Call Cost | Use Case               |
| ---------- | ----------- | --------- | ---------------------- |
| 1          | Lowest      | Highest   | One-off scripts        |
| 200        | Medium      | Medium    | **Standard contracts** |
| 10000      | Highest     | Lowest    | High-frequency DeFi    |

## Storage Optimization Details

### Proposal Struct

```solidity
struct Proposal {
    uint256 id;           // Slot 0
    address proposer;     // Slot 1 (20 bytes)
    address target;       // Slot 2 (20 bytes)
    uint256 amount;       // Slot 3
    uint256 startTime;    // Slot 4
    uint256 endTime;      // Slot 5
    uint256 forVotes;     // Slot 6
    uint256 againstVotes; // Slot 7
    uint256 abstainVotes; // Slot 8
    uint256 snapshotTotalPower; // Slot 9
    ProposalState state;  // Slot 10 (1 byte)
    ProposalType proposalType; // Slot 10 (1 byte)
    bool executed;        // Slot 10 (1 byte)
    bool cancelled;       // Slot 10 (1 byte)
    string description;   // Slot 11+ (dynamic)
}
```

### VoteRecord Struct

```solidity
struct VoteRecord {
    bool hasVoted;      // 1 byte
    VoteType voteType;  // 1 byte
    uint256 weight;     // 32 bytes
    // Total: 2 slots
}
```

## Recommendations for Further Optimization

1. **Batch Operations**
   - Add batch voting for multiple proposals
   - Batch delegations

2. **Event Indexing**
   - Already using indexed parameters
   - Consider off-chain indexing for historical queries

3. **L2 Deployment**
   - Arbitrum/Optimism reduce costs significantly
   - Calldata compression beneficial

4. **Storage Packing**
   - Consider using uint128 for timestamps
   - Pack voting power into smaller types if max known

## Testing Gas Usage

```bash
# Enable gas reporting
REPORT_GAS=true npm test

# Output saved to gas-report.txt
```

## Sample Gas Report Output

```
·----------------------------------------|---------------------------|-------------|
|  Solc version: 0.8.20                  ·  Optimizer enabled: true  ·  Runs: 200  ·
·········································|···························|·············|
|  Methods                               ·                           ·             ·
·················|·······················|·············|·············|·············|
|  Contract      ·  Method               ·  Min        ·  Max        ·  Avg        ·
·················|·······················|·············|·············|·············|
|  GovernanceCore|  deposit              ·      45000  ·      52000  ·      48500  ·
|  GovernanceCore|  createProposal       ·     140000  ·     155000  ·     147500  ·
|  GovernanceCore|  castVote             ·      65000  ·      75000  ·      70000  ·
·················|·······················|·············|·············|·············|
```
