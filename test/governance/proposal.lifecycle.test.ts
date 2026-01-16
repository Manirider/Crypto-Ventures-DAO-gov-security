import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import {
  GovernanceCore,
  GovernanceConfig,
  TimelockController,
  TreasuryVault,
} from "../typechain-types";

describe("Proposal Lifecycle", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, executor, voter1, voter2, voter3, recipient] =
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
    const GUARDIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("GUARDIAN_ROLE"));

    await timelock.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await timelock.grantRole(GUARDIAN_ROLE, admin.address);
    await timelock.grantRole(GUARDIAN_ROLE, await governance.getAddress());
    await treasury.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await governance.grantRole(EXECUTOR_ROLE, executor.address);
    await governance.grantRole(GUARDIAN_ROLE, admin.address);

    await governance
      .connect(proposer)
      .deposit({ value: ethers.parseEther("10") });
    await governance
      .connect(voter1)
      .deposit({ value: ethers.parseEther("50") });
    await governance
      .connect(voter2)
      .deposit({ value: ethers.parseEther("25") });
    await governance
      .connect(voter3)
      .deposit({ value: ethers.parseEther("10") });

    await treasury.deposit(2, { value: ethers.parseEther("100") });

    return {
      governance,
      config,
      timelock,
      treasury,
      admin,
      proposer,
      executor,
      voter1,
      voter2,
      voter3,
      recipient,
    };
  }

  describe("Proposal Creation", function () {
    it("should create a proposal with valid parameters", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      const tx = await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test operational proposal",
          86400,
        );

      const receipt = await tx.wait();
      expect(await governance.proposalCount()).to.equal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.target).to.equal(recipient.address);
      expect(proposal.amount).to.equal(ethers.parseEther("1"));
      expect(proposal.proposalType).to.equal(2);
    });

    it("should revert if proposer has insufficient stake", async function () {
      const { governance, recipient } = await loadFixture(
        deployGovernanceFixture,
      );
      const [, , , , , , , noStake] = await ethers.getSigners();

      await expect(
        governance
          .connect(noStake)
          .createProposal(
            recipient.address,
            ethers.parseEther("1"),
            2,
            "Test proposal",
            86400,
          ),
      ).to.be.revertedWithCustomError(governance, "BelowMinimumStake");
    });

    it("should revert if voting duration is invalid", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance
          .connect(proposer)
          .createProposal(
            recipient.address,
            ethers.parseEther("1"),
            2,
            "Test proposal",
            100,
          ),
      ).to.be.revertedWithCustomError(governance, "InvalidDuration");
    });
  });

  describe("Full Lifecycle", function () {
    it("should complete full lifecycle: Create -> Vote -> Queue -> Execute", async function () {
      const {
        governance,
        treasury,
        timelock,
        proposer,
        executor,
        voter1,
        voter2,
        recipient,
      } = await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Operational expense",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await governance.connect(voter2).castVote(1, 1);

      await time.increase(86401);

      await governance.queueProposal(1);

      let proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(3);

      const timelockDelay = await timelock.getExecuteTime(1);
      await time.increaseTo(timelockDelay);

      const recipientBalanceBefore = await ethers.provider.getBalance(
        recipient.address,
      );

      await governance.connect(executor).executeProposal(1);

      const recipientBalanceAfter = await ethers.provider.getBalance(
        recipient.address,
      );
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(
        ethers.parseEther("1"),
      );

      proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(4);
      expect(proposal.executed).to.be.true;
    });

    it("should defeat proposal if quorum not met", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );
      const [, , , , , , , smallVoter] = await ethers.getSigners();

      await governance
        .connect(smallVoter)
        .deposit({ value: ethers.parseEther("0.1") });

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          0,
          "High conviction proposal",
          259200,
        );

      await governance.connect(smallVoter).castVote(1, 1);

      await time.increase(259201);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });

    it("should defeat proposal if approval threshold not met", async function () {
      const { governance, proposer, voter1, voter2, voter3, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Operational proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 0);
      await governance.connect(voter2).castVote(1, 0);
      await governance.connect(voter3).castVote(1, 1);

      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });
  });

  describe("Proposal Cancellation", function () {
    it("should allow guardian to cancel active proposal", async function () {
      const { governance, admin, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Proposal to cancel",
          86400,
        );

      await governance.connect(admin).cancelProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(5);
      expect(proposal.cancelled).to.be.true;
    });

    it("should allow guardian to cancel queued proposal", async function () {
      const { governance, admin, proposer, voter1, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Proposal to cancel",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await time.increase(86401);
      await governance.queueProposal(1);

      await governance.connect(admin).cancelProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(5);
    });

    it("should revert if non-guardian tries to cancel", async function () {
      const { governance, proposer, voter1, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Proposal",
          86400,
        );

      await expect(governance.connect(voter1).cancelProposal(1)).to.be.reverted;
    });
  });
});
