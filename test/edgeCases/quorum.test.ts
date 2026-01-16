import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Quorum Edge Cases", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, smallVoter, largeVoter, recipient] =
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
      .connect(smallVoter)
      .deposit({ value: ethers.parseEther("1") });
    await governance
      .connect(largeVoter)
      .deposit({ value: ethers.parseEther("100") });

    return { governance, proposer, smallVoter, largeVoter, recipient };
  }

  describe("Quorum Not Reached", function () {
    it("should defeat proposal when quorum not met", async function () {
      const { governance, proposer, smallVoter, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          0,
          "Low participation proposal",
          259200,
        );

      await governance.connect(smallVoter).castVote(1, 1);

      await time.increase(259201);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });

    it("should pass when quorum exactly met", async function () {
      const { governance, proposer, largeVoter, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Just meeting quorum",
          86400,
        );

      await governance.connect(largeVoter).castVote(1, 1);

      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(3);
    });
  });
});
