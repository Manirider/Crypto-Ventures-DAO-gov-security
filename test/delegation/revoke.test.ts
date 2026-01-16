import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Delegation Revocation", function () {
  async function deployGovernanceFixture() {
    const [admin, delegator, delegatee] = await ethers.getSigners();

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

    return { governance, delegator, delegatee };
  }

  describe("Revocation", function () {
    it("should allow revocation of delegation", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(delegator).delegate(delegatee.address);
      expect(await governance.getDelegatee(delegator.address)).to.equal(
        delegatee.address,
      );

      await governance.connect(delegator).revokeDelegation();
      expect(await governance.getDelegatee(delegator.address)).to.equal(
        ethers.ZeroAddress,
      );
    });

    it("should return voting power to delegator after revocation", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      const delegateePowerBefore = await governance.getVotingPower(
        delegatee.address,
      );

      await governance.connect(delegator).delegate(delegatee.address);
      const delegateePowerDelegated = await governance.getVotingPower(
        delegatee.address,
      );
      expect(delegateePowerDelegated).to.be.gt(delegateePowerBefore);

      await governance.connect(delegator).revokeDelegation();
      const delegateePowerAfter = await governance.getVotingPower(
        delegatee.address,
      );
      expect(delegateePowerAfter).to.equal(delegateePowerBefore);
    });

    it("should emit DelegationRevoked event", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(delegator).delegate(delegatee.address);

      await expect(governance.connect(delegator).revokeDelegation()).to.emit(
        governance,
        "DelegationRevoked",
      );
    });

    it("should revert if not delegating", async function () {
      const { governance, delegator } = await loadFixture(
        deployGovernanceFixture,
      );

      await expect(
        governance.connect(delegator).revokeDelegation(),
      ).to.be.revertedWithCustomError(governance, "NotDelegated");
    });
  });

  describe("Re-delegation After Revocation", function () {
    it("should allow delegation after revocation", async function () {
      const { governance, delegator, delegatee } = await loadFixture(
        deployGovernanceFixture,
      );
      const [, , , newDelegatee] = await ethers.getSigners();
      await governance
        .connect(newDelegatee)
        .deposit({ value: ethers.parseEther("10") });

      await governance.connect(delegator).delegate(delegatee.address);
      await governance.connect(delegator).revokeDelegation();
      await governance.connect(delegator).delegate(newDelegatee.address);

      expect(await governance.getDelegatee(delegator.address)).to.equal(
        newDelegatee.address,
      );
    });
  });
});
