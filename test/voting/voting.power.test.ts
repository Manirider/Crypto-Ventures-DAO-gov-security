import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Voting Power", function () {
  async function deployGovernanceFixture() {
    const [admin, whale, medium, small] = await ethers.getSigners();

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

    return { governance, admin, whale, medium, small };
  }

  describe("Square Root Calculation", function () {
    it("should calculate voting power as sqrt of stake", async function () {
      const { governance, whale, medium, small } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(whale)
        .deposit({ value: ethers.parseEther("100") });
      await governance
        .connect(medium)
        .deposit({ value: ethers.parseEther("25") });
      await governance
        .connect(small)
        .deposit({ value: ethers.parseEther("1") });

      const whalePower = await governance.getVotingPower(whale.address);
      const mediumPower = await governance.getVotingPower(medium.address);
      const smallPower = await governance.getVotingPower(small.address);

      expect(whalePower).to.be.gt(0);
      expect(mediumPower).to.be.gt(0);
      expect(smallPower).to.be.gt(0);

      expect(whalePower).to.be.lt(ethers.parseEther("100"));

      const ratio = Number(whalePower) / Number(smallPower);
      expect(ratio).to.be.closeTo(10, 1);
    });

    it("should return zero power for zero stake", async function () {
      const { governance } = await loadFixture(deployGovernanceFixture);
      const [, , , , noStake] = await ethers.getSigners();

      const power = await governance.getVotingPower(noStake.address);
      expect(power).to.equal(0);
    });
  });

  describe("Whale Protection", function () {
    it("should enforce maximum voting power cap", async function () {
      const { governance, whale, small } = await loadFixture(
        deployGovernanceFixture,
      );

      await governance
        .connect(whale)
        .deposit({ value: ethers.parseEther("1000") });
      await governance
        .connect(small)
        .deposit({ value: ethers.parseEther("1") });

      const whalePower = await governance.getVotingPower(whale.address);
      const totalStaked = await governance.getTotalStaked();

      const maxPower = (totalStaked * BigInt(1000)) / BigInt(10000);
      expect(whalePower).to.be.lte(maxPower);
    });
  });

  describe("Stake Management", function () {
    it("should increase voting power with deposits", async function () {
      const { governance, medium } = await loadFixture(deployGovernanceFixture);

      await governance
        .connect(medium)
        .deposit({ value: ethers.parseEther("10") });
      const powerBefore = await governance.getVotingPower(medium.address);

      await governance
        .connect(medium)
        .deposit({ value: ethers.parseEther("10") });
      const powerAfter = await governance.getVotingPower(medium.address);

      expect(powerAfter).to.be.gt(powerBefore);
    });

    it("should decrease voting power with withdrawals", async function () {
      const { governance, medium } = await loadFixture(deployGovernanceFixture);

      await governance
        .connect(medium)
        .deposit({ value: ethers.parseEther("20") });
      const powerBefore = await governance.getVotingPower(medium.address);

      await governance.connect(medium).withdraw(ethers.parseEther("10"));
      const powerAfter = await governance.getVotingPower(medium.address);

      expect(powerAfter).to.be.lt(powerBefore);
    });

    it("should track stake correctly", async function () {
      const { governance, medium } = await loadFixture(deployGovernanceFixture);

      await governance
        .connect(medium)
        .deposit({ value: ethers.parseEther("50") });
      expect(await governance.getStake(medium.address)).to.equal(
        ethers.parseEther("50"),
      );

      await governance.connect(medium).withdraw(ethers.parseEther("20"));
      expect(await governance.getStake(medium.address)).to.equal(
        ethers.parseEther("30"),
      );
    });
  });
});
