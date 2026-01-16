import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Voting Restrictions", function () {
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
      .deposit({ value: ethers.parseEther("50") });
    await governance
      .connect(voter2)
      .deposit({ value: ethers.parseEther("25") });

    return { governance, proposer, voter1, voter2, recipient };
  }

  describe("Single Vote Enforcement", function () {
    it("should prevent double voting", async function () {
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

      await expect(
        governance.connect(voter1).castVote(1, 0),
      ).to.be.revertedWithCustomError(governance, "AlreadyVoted");
    });

    it("should track voting status correctly", async function () {
      const { governance, proposer, voter1, voter2, recipient } =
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

      expect(await governance.hasVoted(1, voter1.address)).to.be.false;

      await governance.connect(voter1).castVote(1, 1);

      expect(await governance.hasVoted(1, voter1.address)).to.be.true;
      expect(await governance.hasVoted(1, voter2.address)).to.be.false;
    });
  });

  describe("Voting Window Enforcement", function () {
    it("should allow voting during active period", async function () {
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

      await expect(governance.connect(voter1).castVote(1, 1)).to.not.be
        .reverted;
    });

    it("should prevent voting after period ends", async function () {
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

      await time.increase(86401);

      await expect(
        governance.connect(voter1).castVote(1, 1),
      ).to.be.revertedWithCustomError(governance, "VotingEnded");
    });
  });

  describe("Voting Power Requirements", function () {
    it("should prevent voting with zero power", async function () {
      const { governance, proposer, recipient } = await loadFixture(
        deployGovernanceFixture,
      );
      const [, , , , , noStake] = await ethers.getSigners();

      await governance
        .connect(proposer)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await expect(
        governance.connect(noStake).castVote(1, 1),
      ).to.be.revertedWithCustomError(governance, "NoVotingPower");
    });

    it("should record vote weight correctly", async function () {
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

      const powerBefore = await governance.getVotingPower(voter1.address);
      await governance.connect(voter1).castVote(1, 1);

      const voteWeight = await governance.getVoteWeight(1, voter1.address);
      expect(voteWeight).to.equal(powerBefore);
    });
  });
});
