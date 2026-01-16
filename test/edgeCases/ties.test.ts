import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Voting Ties Edge Case", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, voter1, voter2, recipient] =
      await ethers.getSigners();

    const GovernanceConfig =
      await ethers.getContractFactory("GovernanceConfig");
    const config = await GovernanceConfig.deploy(admin.address);

    const TimelockController =
      await ethers.getContractFactory("TimelockController");
    const timelock = await TimelockController.deploy(
      admin.address,
      admin.address,
    );

    const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
    const treasury = await TreasuryVault.deploy(admin.address);

    const GovernanceCore = await ethers.getContractFactory("GovernanceCore");
    const governance = await GovernanceCore.deploy(
      admin.address,
      await config.getAddress(),
      await timelock.getAddress(),
      await treasury.getAddress(),
    );

    const GOVERNANCE_ROLE = ethers.keccak256(
      ethers.toUtf8Bytes("GOVERNANCE_ROLE"),
    );
    await timelock.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await treasury.grantRole(GOVERNANCE_ROLE, await governance.getAddress());

    await governance
      .connect(proposer)
      .deposit({ value: ethers.parseEther("10") });
    await governance
      .connect(voter1)
      .deposit({ value: ethers.parseEther("100") });
    await governance
      .connect(voter2)
      .deposit({ value: ethers.parseEther("100") });

    return { governance, proposer, voter1, voter2, recipient };
  }

  describe("Tie Resolution", function () {
    it("should defeat proposal when votes are exactly tied", async function () {
      const { governance, proposer, voter1, voter2, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Tied proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await governance.connect(voter2).castVote(1, 0);

      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });

    it("should track vote counts correctly in a tie", async function () {
      const { governance, proposer, voter1, voter2, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Tied proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await governance.connect(voter2).castVote(1, 0);

      const proposal = await governance.getProposal(1);
      expect(proposal.forVotes).to.equal(proposal.againstVotes);
    });
  });
});
