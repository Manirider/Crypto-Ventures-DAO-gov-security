import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Voting Window", function () {
  async function deployGovernanceFixture() {
    const [admin, proposer, voter1, recipient] = await ethers.getSigners();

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
      .deposit({ value: ethers.parseEther("50") });

    return { governance, config, proposer, voter1, recipient };
  }

  describe("Minimum Duration", function () {
    it("should enforce minimum voting duration per type", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance
          .connect(proposer)
          .createProposal(
            recipient.address,
            ethers.parseEther("1"),
            0,
            "High conviction",
            86400,
          ),
      ).to.be.revertedWithCustomError(governance, "InvalidDuration");

      await expect(
        governance
          .connect(proposer)
          .createProposal(
            recipient.address,
            ethers.parseEther("1"),
            0,
            "High conviction",
            259200,
          ),
      ).to.not.be.reverted;
    });
  });

  describe("Maximum Duration", function () {
    it("should enforce maximum voting duration", async function () {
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
            "Too long",
            1000000,
          ),
      ).to.be.revertedWithCustomError(governance, "InvalidDuration");
    });
  });

  describe("Time Tracking", function () {
    it("should track start and end times correctly", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );

      const tx = await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      const proposal = await governance.getProposal(1);
      expect(proposal.startTime).to.equal(block!.timestamp);
      expect(proposal.endTime).to.equal(block!.timestamp + 86400);
    });
  });
});
