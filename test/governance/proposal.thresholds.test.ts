import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Proposal Thresholds", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, voter1, voter2, voter3, voter4, recipient] =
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
    await governance
      .connect(voter3)
      .deposit({ value: ethers.parseEther("100") });
    await governance
      .connect(voter4)
      .deposit({ value: ethers.parseEther("100") });

    return {
      governance,
      config,
      admin,
      proposer,
      voter1,
      voter2,
      voter3,
      voter4,
      recipient,
    };
  }

  describe("Quorum Requirements", function () {
    it("HIGH_CONVICTION requires 50% quorum", async function () {
      const { governance, config, proposer, voter1, recipient } =
        await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(0);
      expect(cfg.quorumBps).to.equal(5000);

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          0,
          "High conviction proposal",
          259200,
        );

      await governance.connect(voter1).castVote(1, 1);
      await time.increase(259201);

      await governance.queueProposal(1);

      const proposal = await governance.getProposal(1);
      expect(proposal.state).to.equal(2);
    });

    it("EXPERIMENTAL requires 30% quorum", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(1);
      expect(cfg.quorumBps).to.equal(3000);
    });

    it("OPERATIONAL requires 20% quorum", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(2);
      expect(cfg.quorumBps).to.equal(2000);
    });
  });

  describe("Approval Requirements", function () {
    it("HIGH_CONVICTION requires 67% approval", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(0);
      expect(cfg.approvalBps).to.equal(6700);
    });

    it("EXPERIMENTAL requires 51% approval", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(1);
      expect(cfg.approvalBps).to.equal(5100);
    });

    it("OPERATIONAL requires 51% approval", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(2);
      expect(cfg.approvalBps).to.equal(5100);
    });
  });

  describe("Timelock Delays", function () {
    it("HIGH_CONVICTION has 3-day timelock", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(0);
      expect(cfg.timelockDelay).to.equal(3 * 86400);
    });

    it("EXPERIMENTAL has 2-day timelock", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(1);
      expect(cfg.timelockDelay).to.equal(2 * 86400);
    });

    it("OPERATIONAL has 1-day timelock", async function () {
      const { config } = await loadFixture(deployGovernanceFixture);

      const cfg = await config.getConfig(2);
      expect(cfg.timelockDelay).to.equal(1 * 86400);
    });
  });

  describe("Config Updates", function () {
    it("should allow admin to update config", async function () {
      const { config, admin } = await loadFixture(deployGovernanceFixture);

      await config
        .connect(admin)
        .setProposalConfig(2, 1000, 5500, 43200, 43200, 172800);

      const cfg = await config.getConfig(2);
      expect(cfg.quorumBps).to.equal(1000);
      expect(cfg.approvalBps).to.equal(5500);
    });

    it("should revert if quorum exceeds 100%", async function () {
      const { config, admin } = await loadFixture(deployGovernanceFixture);

      await expect(
        config
          .connect(admin)
          .setProposalConfig(2, 15000, 5100, 86400, 86400, 259200),
      ).to.be.revertedWithCustomError(config, "InvalidConfiguration");
    });
  });
});
