# Architecture Documentation

## System Overview

CryptoVentures DAO implements a modular governance architecture inspired by Compound, Aave, and MakerDAO governance patterns.

```mermaid
graph TB
    subgraph Governance
        GC[GovernanceCore]
        PM[ProposalManager]
        VL[VotingLogic]
        DL[Delegation]
        CF[GovernanceConfig]
    end

    subgraph Treasury
        TV[TreasuryVault]
        TA[TreasuryAllocator]
    end

    subgraph Timelock
        TC[TimelockController]
    end

    subgraph Access
        RL[Roles]
    end

    GC --> PM
    GC --> VL
    GC --> DL
    GC --> CF
    GC --> TC
    GC --> TV
    GC --> RL
    TA --> TV
```

## Module Responsibilities

### GovernanceCore

**Primary Entry Point** - Integrates all governance subsystems.

- Manages member stakes (deposit/withdraw)
- Orchestrates proposal lifecycle
- Coordinates voting with delegation
- Triggers treasury transfers on execution

### GovernanceConfig

**Configuration Management** - Per-proposal-type parameters.

| Parameter    | HIGH_CONVICTION | EXPERIMENTAL | OPERATIONAL |
| ------------ | --------------- | ------------ | ----------- |
| Quorum       | 50%             | 30%          | 20%         |
| Approval     | 67%             | 51%          | 51%         |
| Timelock     | 3 days          | 2 days       | 1 day       |
| Min Duration | 3 days          | 2 days       | 1 day       |
| Max Duration | 14 days         | 7 days       | 3 days      |

### VotingLogic

**Voting Power Calculation** - Anti-whale mechanism.

```
votingPower = sqrt(stake)
maxPower = totalStaked * 10%
effectivePower = min(votingPower, maxPower)
```

### Delegation

**Proxy Voting** - Enables voting power transfer.

- Delegates receive delegator's voting power
- Delegators cannot vote while delegating
- Revocation returns power to delegator

### ProposalManager

**Proposal Storage** - Handles proposal state and vote records.

States: `Active → Defeated | Queued → Executed | Cancelled | Expired`

### TimelockController

**Delayed Execution** - Security buffer for approved proposals.

- Minimum delay: 1 day
- Maximum delay: 30 days
- Grace period: 14 days

### TreasuryVault

**Fund Management** - Multi-bucket ETH treasury.

Buckets:

1. HIGH_CONVICTION (1000 ETH limit)
2. EXPERIMENTAL (500 ETH limit)
3. OPERATIONAL (100 ETH limit)

### Roles

**Access Control** - Inherited from OpenZeppelin AccessControl.

| Role          | Permissions                           |
| ------------- | ------------------------------------- |
| DEFAULT_ADMIN | Grant/revoke roles                    |
| PROPOSER      | Create proposals (requires min stake) |
| EXECUTOR      | Execute queued proposals              |
| GUARDIAN      | Cancel proposals, pause system        |
| TREASURER     | Manage bucket configurations          |

## Data Flow

### Proposal Lifecycle

```
1. Create (proposer)
   └─► State: Active, voting begins

2. Vote (members)
   └─► Votes recorded with weight

3. Queue (anyone, after voting ends)
   └─► Check quorum & approval
   └─► State: Queued or Defeated

4. Execute (executor, after timelock)
   └─► Transfer funds from treasury
   └─► State: Executed
```

### Vote Recording

```
1. Validate proposal is Active
2. Check voting window
3. Verify not already voted
4. Calculate power (own + delegated)
5. Record vote with weight
6. Update proposal totals
```

## Inheritance Hierarchy

```
GovernanceCore
├── ProposalManager
├── Delegation
│   └── VotingLogic
├── Roles
│   └── AccessControl (OZ)
├── ReentrancyGuard (OZ)
└── Pausable (OZ)
```

## Storage Layout

### GovernanceCore

- `proposalCount`: uint256
- `_proposals`: mapping(uint256 => Proposal)
- `_voteRecords`: mapping(uint256 => mapping(address => VoteRecord))
- `_stakes`: mapping(address => uint256)
- `_totalStaked`: uint256
- `_delegatee`: mapping(address => address)
- `_delegatedPower`: mapping(address => uint256)

### TreasuryVault

- `balances`: mapping(Bucket => uint256)
- `bucketConfigs`: mapping(Bucket => BucketConfig)

### TimelockController

- `operations`: mapping(bytes32 => Operation)
- `proposalToOperation`: mapping(uint256 => bytes32)

## External Dependencies

- **@openzeppelin/contracts v5.0**
  - AccessControl
  - ReentrancyGuard
  - Pausable

## Upgrade Considerations

The current architecture is non-upgradeable. For production deployment, consider:

- UUPS proxy pattern for GovernanceCore
- Separate storage contracts
- Migration scripts for state transfer
