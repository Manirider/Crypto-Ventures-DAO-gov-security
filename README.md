# CryptoVentures DAO

**A production-ready governance system for decentralized investment funds.**

CryptoVentures DAO enables stakeholders to collectively manage treasury allocations through proposals, voting, and timelocked execution—all on-chain, transparent, and trustless.



## Why This Exists

Traditional investment funds rely on centralized decision-makers. DAOs flip that model—but most DAO tooling is either too simple (basic multisig) or too complex (full governance frameworks with weeks of setup).

CryptoVentures DAO sits in the sweet spot: **powerful enough for real treasury management, simple enough to deploy in minutes.**

## What It Does

### Stake-Weighted Voting with Whale Protection

Members stake ETH to participate. But here's the twist—voting power scales with the **square root** of stake. Someone with 100 ETH gets ~10x the voting power of someone with 1 ETH, not 100x.

This prevents wealthy participants from dominating decisions while still rewarding larger commitments.

### Three-Tier Proposal System

Not all decisions are equal. A strategic investment of 50 ETH shouldn't have the same approval bar as reimbursing 0.5 ETH for gas costs.

| Proposal Type | Quorum | Approval Required | Timelock |
|---------------|--------|-------------------|----------|
| **High Conviction** | 50% | 67% (supermajority) | 3 days |
| **Experimental** | 30% | 51% (simple majority) | 2 days |
| **Operational** | 20% | 51% (simple majority) | 1 day |

### Treasury Buckets

Funds are allocated across three buckets with configurable limits:
- **High Conviction** — Major strategic investments (up to 1000 ETH)
- **Experimental** — Smaller bets, DeFi yield strategies (up to 500 ETH)
- **Operational** — Day-to-day expenses (up to 100 ETH)

### Delegation

Can't follow every proposal? Delegate your voting power to someone you trust. They vote on your behalf, and you can reclaim your power anytime.

### Guardian Controls

Things go wrong. A guardian role can pause the system or cancel malicious proposals during the timelock period—emergency brakes for the DAO.


## Quick Start

# Clone and install
git clone <repo-url>
cd crypto-ventures-dao-gov-system
npm install

# Run tests (113 tests, ~2s)
npm test

# Start local blockchain
npm run node

# In another terminal: deploy contracts
npm run deploy

# Seed with test data (optional)
npm run seed

After seeding, you'll have 5 members with stakes, 3 active proposals, and a funded treasury ready to explore.

## Project Structure

contracts/
├── governance/           # Core voting and proposal logic
│   ├── GovernanceCore.sol     # Main entry point
│   ├── VotingLogic.sol        # Stake → voting power math
│   ├── Delegation.sol         # Proxy voting
│   └── ProposalManager.sol    # Proposal state machine
├── treasury/             # Fund management
│   └── TreasuryVault.sol      # Multi-bucket accounting
├── timelock/             # Delayed execution
│   └── TimelockController.sol
└── access/               # Role-based permissions
    └── Roles.sol

test/                     # 113 test cases across 19 files
scripts/
├── deploy.ts             # One-command deployment
└── seed.ts               # Populate with test data
docs/                     # Architecture, security, gas analysis

## Using the Contracts

### Become a Member
-solidity
governance.deposit{value: 10 ether}();

### Create a Proposal
-solidity
governance.createProposal(
    recipientAddress,     // Who receives the funds
    5 ether,              // Amount
    ProposalType.EXPERIMENTAL,
    "Invest in Protocol X",
    2 days                // Voting duration
);

### Vote
-solidity
governance.castVote(proposalId, VoteType.For);  // or Against, Abstain

### After Voting Ends
-solidity
// Anyone can finalize
governance.queueProposal(proposalId);

// After timelock expires, executor can complete
governance.executeProposal(proposalId);

## Design Decisions

**Why square root voting?** Linear voting (1 token = 1 vote) lets whales dominate. Quadratic voting is ideal but complex. Square root is a practical middle ground—tested by real DAOs.

**Why three proposal tiers?** Borrowed from corporate governance. Big decisions need more buy-in. Small operational calls shouldn't require 67% approval.

**Why timelocks?** Time gives the community a window to react. If a malicious proposal somehow passes, guardians have 1-3 days to cancel before funds move.

**Why separate treasury buckets?** Earmarking funds prevents a single proposal from draining everything. The "Experimental" bucket running low? That's a feature, not a bug—it limits risk exposure.

## Security Considerations

- **ReentrancyGuard** on all external calls that move funds
- **Pausable** system for emergencies  
- **Role separation** — proposers, executors, and guardians are distinct
- **Snapshot voting** — power is locked at proposal creation to prevent manipulation
- **Grace periods** — proposals expire if not executed within 14 days

See [SECURITY.md](docs/SECURITY.md) for the full threat model.

## Testing
npm test                  # Run all 113 tests
npm run test:gas          # Include gas reporting
npm run coverage          # Generate coverage report

The test suite covers:
- Complete proposal lifecycle (create → vote → queue → execute)
- Edge cases (ties, zero votes, expired proposals, quorum failures)
- Access control (unauthorized actions revert correctly)
- Delegation flows and revocation
- Treasury limits and fund isolation

## Deployment

**Local (Hardhat Network)**
npm run node              
npm run deploy            

**Testnet (Sepolia)**
# Add to .env:
# DEPLOYER_PRIVATE_KEY=0x...
# SEPOLIA_RPC_URL=https://...
# ETHERSCAN_API_KEY=...

npm run deploy:sepolia
## Gas Costs (Estimates)

| Operation | Gas |
|-----------|-----|
| Deposit stake | ~50k |
| Create proposal | ~150k |
| Cast vote | ~70k |
| Execute proposal | ~100k |

Optimized with custom errors, struct packing, and the Solidity 0.8.20 optimizer.

## What's Next

This system is designed to be extended:
- **Token-based voting** — Replace ETH staking with ERC20 governance tokens
- **Off-chain voting** — Snapshot integration for gas-free voting
- **Upgradability** — UUPS proxy pattern for contract upgrades
- **Multi-chain** — Deploy treasury vaults on L2s for lower costs


## License

MIT — use it, fork it, improve it.
Built with Hardhat, OpenZeppelin, and a lot of coffee.

## Author

MANIKANTA SURYASAI
BLOCKCHAIN DEVELOPER | AIML ENGINEER


