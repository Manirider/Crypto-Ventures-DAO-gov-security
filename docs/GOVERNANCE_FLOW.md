# Governance Flow Documentation

## Proposal Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: createProposal()
    Active --> Queued: queueProposal() [passed]
    Active --> Defeated: queueProposal() [failed]
    Active --> Expired: finalizeExpiredProposal() [no votes]
    Active --> Cancelled: cancelProposal()
    Queued --> Executed: executeProposal()
    Queued --> Cancelled: cancelProposal()
    Defeated --> [*]
    Executed --> [*]
    Cancelled --> [*]
    Expired --> [*]
```

## Step-by-Step Flow

### 1. Member Joins DAO

```
User deposits ETH → Receives stake → Gets voting power
```

**Code:**

```solidity
governance.deposit{ value: 10 ether }();
```

**Result:**

- `stakes[user] = 10 ether`
- `totalStaked += 10 ether`
- Voting power = sqrt(10 ether)

### 2. Create Proposal

```
Proposer → Validates stake → Creates proposal → Voting starts
```

**Requirements:**

- Minimum 1 ETH stake
- Valid voting duration for proposal type
- Non-zero target and amount

**Code:**

```solidity
governance.createProposal(
    targetAddress,
    5 ether,
    ProposalType.EXPERIMENTAL,
    "Invest in Protocol X",
    2 days  // voting duration
);
```

### 3. Voting Period

```
Members vote → Votes weighted by power → Delegate votes included
```

**Vote Types:**

- `0` = Against
- `1` = For
- `2` = Abstain

**Constraints:**

- One vote per member per proposal
- Cannot vote if delegating
- Must have voting power > 0
- Within voting window

### 4. Proposal Resolution

```
Voting ends → Check quorum → Check approval → Queue or Defeat
```

**Quorum Check:**

```
totalVotes >= (snapshotTotalPower * quorumBps) / 10000
```

**Approval Check:**

```
forVotes >= (totalVotes * approvalBps) / 10000
```

### 5. Timelock Queue

```
Proposal queued → Delay starts → Grace period begins
```

**Timeline:**

```
├─── Queue ────────────┬─── Timelock Delay ───┬─── Grace Period ───┤
│    (block.timestamp) │      (1-3 days)      │     (14 days)      │
│                      │                      │                    │
│                      ▼ Executable           ▼ Expires            │
```

### 6. Execution

```
Executor calls execute → Funds transferred → State updated
```

**Checks:**

- Timelock delay passed
- Within grace period
- Not cancelled
- Not already executed

**Result:**

- Funds transferred from treasury to target
- Proposal state = Executed

## Delegation Flow

```mermaid
sequenceDiagram
    participant A as Delegator
    participant G as Governance
    participant B as Delegatee

    A->>G: delegate(B)
    G->>G: Transfer voting power
    Note over G: A cannot vote while delegating

    B->>G: castVote(proposalId, For)
    G->>G: Uses B's power + delegated power

    A->>G: revokeDelegation()
    G->>G: Return voting power to A
```

## Vote Weight Calculation

```
Base Power:           sqrt(stake)
Capped Power:         min(basePower, totalStaked * 10%)
Delegated Power:      sum(delegator base powers)
Total Power:          cappedPower + delegatedPower
```

**Example:**

```
User A: 100 ETH stake, 10 votes base
User B: 1 ETH stake, 1 vote base
User C: 25 ETH stake, 5 votes base

If B delegates to A:
- A's total power = 10 + 1 = 11 votes
- B cannot vote independently
```

## Emergency Flows

### Guardian Pause

```
Guardian → pause() → All deposits/votes/executions blocked
```

### Guardian Cancel

```
Guardian → cancelProposal(id) → Proposal cancelled
                              → Timelock cancelled (if queued)
```

### Resume Operations

```
Guardian → unpause() → Normal operations resume
```
