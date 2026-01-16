import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Zero Votes Edge Case", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, recipient] = await ethers.getSigners();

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
    await treasury.deposit(2, { value: ethers.parseEther("100") });

    return { governance, proposer, recipient };
  }

  describe("Proposal With Zero Votes", function () {
    it("should handle proposal with no votes by marking as expired", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Proposal with no votes",
          86400,
        );

      await time.increase(86401);

      await governance.finalizeExpiredProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(6);
    });

    it("should not allow queuing proposal with zero votes", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Proposal with no votes",
          86400,
        );

      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });
  });
});
