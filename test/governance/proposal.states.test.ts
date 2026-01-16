import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Proposal States", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, executor, voter1, voter2, recipient] =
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
      .connect(voter1)
      .deposit({ value: ethers.parseEther("50") });
    await governance
      .connect(voter2)
      .deposit({ value: ethers.parseEther("25") });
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
      recipient,
    };
  }

  describe("State Transitions", function () {
    it("should start in Active state", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(1);
    });

    it("should transition to Queued when approved", async function () {
      const { governance, proposer, voter1, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(3);
    });

    it("should transition to Defeated when rejected", async function () {
      const { governance, proposer, voter1, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 0);
      await time.increase(86401);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });

    it("should transition to Executed after timelock", async function () {
      const { governance, timelock, proposer, executor, voter1, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await governance.connect(voter1).castVote(1, 1);
      await time.increase(86401);

      await governance.queueProposal(1);

      const executeTime = await timelock.getExecuteTime(1);
      await time.increaseTo(executeTime);

      await governance.connect(executor).executeProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(4);
    });

    it("should transition to Cancelled when guardian cancels", async function () {
      const { governance, admin, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await governance.connect(admin).cancelProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(5);
    });
  });

  describe("State Query", function () {
    it("should correctly report current state", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      const state = await governance.getProposalState(1);
      expect(state).to.equal(1);
    });

    it("should revert for non-existent proposal", async function () {
      const { governance } = await loadFixture(deployGovernanceFixture);

      await expect(
        governance.getProposalState(999),
      ).to.be.revertedWithCustomError(governance, "ProposalNotFound");
    });
  });
});
