import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Delegation", function () {
  async function deployGovernanceFixture() {
    const [admin, delegator, delegatee, voter1, recipient] =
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
      .connect(delegator)
      .deposit({ value: ethers.parseEther("50") });
    await governance
      .connect(delegatee)
      .deposit({ value: ethers.parseEther("25") });
    await governance
      .connect(voter1)
      .deposit({ value: ethers.parseEther("10") });

    return { governance, admin, delegator, delegatee, voter1, recipient };
  }

  describe("Basic Delegation", function () {
    it("should allow delegation to another address", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(delegator).delegate(delegatee.address);

      expect(await governance.getDelegatee(delegator.address)).to.equal(
        delegatee.address,
      );
    });

    it("should transfer voting power to delegatee", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      const delegatorPower = await governance.getVotingPower(delegator.address);
      const delegateePowerBefore = await governance.getVotingPower(
        delegatee.address,
      );

      await governance.connect(delegator).delegate(delegatee.address);

      const delegateePowerAfter = await governance.getVotingPower(
        delegatee.address,
      );
      expect(delegateePowerAfter).to.be.gt(delegateePowerBefore);
    });

    it("should emit Delegated event", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance.connect(delegator).delegate(delegatee.address),
      ).to.emit(governance, "Delegated");
    });
  });

  describe("Delegation Restrictions", function () {
    it("should prevent self-delegation", async function () {
      const { governance, delegator } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance.connect(delegator).delegate(delegator.address),
      ).to.be.revertedWithCustomError(governance, "SelfDelegation");
    });

    it("should prevent delegation to zero address", async function () {
      const { governance, delegator } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance.connect(delegator).delegate(ethers.ZeroAddress),
      ).to.be.revertedWithCustomError(governance, "ZeroAddress");
    });

    it("should prevent double delegation", async function () {
      const { governance, delegator, delegatee, voter1 } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(delegator).delegate(delegatee.address);

      await expect(
        governance.connect(delegator).delegate(voter1.address),
      ).to.be.revertedWithCustomError(governance, "AlreadyDelegated");
    });

    it("should prevent delegation with zero voting power", async function () {
      const { governance, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );
      const [, , , , , noStake] = await ethers.getSigners();

      await expect(
        governance.connect(noStake).delegate(delegatee.address),
      ).to.be.revertedWithCustomError(governance, "NoVotingPower");
    });
  });

  describe("Delegator Cannot Vote", function () {
    it("should prevent delegator from voting", async function () {
      const { governance, delegator, delegatee, voter1, recipient } =
        await loadFixture(deployGovernanceFixture);

      await governance
        .connect(voter1)
        .deposit({ value: ethers.parseEther("1") });

      await governance
        .connect(voter1)
        .createProposal(
          recipient.address,
          ethers.parseEther("1"),
          2,
          "Test proposal",
          86400,
        );

      await governance.connect(delegator).delegate(delegatee.address);

      await expect(
        governance.connect(delegator).castVote(1, 1),
      ).to.be.revertedWithCustomError(governance, "AlreadyDelegated");
    });
  });
});
