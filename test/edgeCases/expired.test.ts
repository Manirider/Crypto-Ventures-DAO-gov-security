import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Expired Proposals Edge Case", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, voter, executor, recipient] =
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
    const EXECUTOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("EXECUTOR_ROLE"));

    await timelock.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await treasury.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await governance.grantRole(EXECUTOR_ROLE, executor.address);

    await governance
      .connect(proposer)
      .deposit({ value: ethers.parseEther("10") });
    await governance
      .connect(voter)
      .deposit({ value: ethers.parseEther("100") });
    await treasury.deposit(2, { value: ethers.parseEther("100") });

    return { governance, timelock, proposer, voter, executor, recipient };
  }

  describe("Expired Timelock", function () {
    it("should prevent execution after grace period", async function () {
      const { governance, timelock, proposer, voter, executor, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Will expire",
          86400,
        );

      await governance.connect(voter).castVote(1, 1);
      await time.increase(86401);
      await governance.queueProposal(1);

      const executeTime = await timelock.getExecuteTime(1);
      await time.increaseTo(executeTime + BigInt(14 * 86400 + 1));

      await expect(
        governance.connect(executor).executeProposal(1),
      ).to.be.revertedWithCustomError(governance, "TimelockNotReady");
    });
  });

  describe("Voting Period Expiry", function () {
    it("should prevent voting after period ends", async function () {
      const { governance, proposer, voter, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Voting will expire",
          86400,
        );

      await time.increase(86401);

      await expect(
        governance.connect(voter).castVote(1, 1),
      ).to.be.revertedWithCustomError(governance, "VotingEnded");
    });
  });

  describe("Finalize Expired Proposals", function () {
    it("should finalize expired proposals correctly", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "No votes proposal",
          86400,
        );

      await time.increase(86401);

      await governance.finalizeExpiredProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(6);
    });

    it("should not allow finalizing active proposals", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Still active",
          86400,
        );

      await expect(
        governance.finalizeExpiredProposal(1),
      ).to.be.revertedWithCustomError(governance, "VotingNotStarted");
    });
  });
});
