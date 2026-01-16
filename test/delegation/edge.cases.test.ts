import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Delegation Edge Cases", function () {
  async function deployGovernanceFixture() {
    const [admin, user1, user2, user3] = await ethers.getSigners();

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
      .connect(user1)
      .deposit({ value: ethers.parseEther("100") });
    await governance.connect(user2).deposit({ value: ethers.parseEther("50") });
    await governance.connect(user3).deposit({ value: ethers.parseEther("25") });

    return { governance, admin, user1, user2, user3 };
  }

  describe("Multiple Delegators", function () {
    it("should accumulate delegated power from multiple delegators", async function () {
      const { governance, user1, user2, user3 } = await loadFixture(
        deployGovernanceFixture,
      );

      const user3PowerBefore = await governance.getVotingPower(user3.address);

      await governance.connect(user1).delegate(user3.address);
      const user3PowerAfterFirst = await governance.getVotingPower(
        user3.address,
      );

      await governance.connect(user2).delegate(user3.address);
      const user3PowerAfterSecond = await governance.getVotingPower(
        user3.address,
      );

      expect(user3PowerAfterFirst).to.be.gt(user3PowerBefore);
      expect(user3PowerAfterSecond).to.be.gt(user3PowerAfterFirst);
    });
  });

  describe("Withdrawal Restrictions", function () {
    it("should prevent withdrawal while delegating", async function () {
      const { governance, user1, user2 } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(user1).delegate(user2.address);

      await expect(
        governance.connect(user1).withdraw(ethers.parseEther("50")),
      ).to.be.revertedWithCustomError(governance, "AlreadyDelegated");
    });

    it("should allow withdrawal after revoking delegation", async function () {
      const { governance, user1, user2 } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance.connect(user1).delegate(user2.address);
      await governance.connect(user1).revokeDelegation();

      await expect(governance.connect(user1).withdraw(ethers.parseEther("50")))
        .to.not.be.reverted;
    });
  });

  describe("Delegated Power Queries", function () {
    it("should correctly report delegated power", async function () {
      const { governance, user1, user2 } = await loadFixture(
        deployGovernanceFixture,
      );

      expect(await governance.getDelegatedPower(user2.address)).to.equal(0);

      await governance.connect(user1).delegate(user2.address);

      const delegatedPower = await governance.getDelegatedPower(user2.address);
      expect(delegatedPower).to.be.gt(0);
    });
  });
});
