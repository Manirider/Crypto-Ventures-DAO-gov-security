import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Treasury Withdraw/Transfer", function () {
  async function deployTreasuryFixture() {
    const [admin, governance, recipient] = await ethers.getSigners();

    const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
    const treasury = await TreasuryVault.deploy(admin.address);

    const GOVERNANCE_ROLE = ethers.keccak256(
      ethers.toUtf8Bytes("GOVERNANCE_ROLE"),
    );
    await treasury.grantRole(GOVERNANCE_ROLE, governance.address);

    await treasury.deposit(0, { value: ethers.parseEther("100") });
    await treasury.deposit(1, { value: ethers.parseEther("50") });
    await treasury.deposit(2, { value: ethers.parseEther("20") });

    return { treasury, admin, governance, recipient };
  }

  describe("Fund Transfer", function () {
    it("should transfer funds from governance", async function () {
      const { treasury, governance, recipient } = await loadFixture(
        deployTreasuryFixture,
      );

      const balanceBefore = await ethers.provider.getBalance(recipient.address);

      await treasury
        .connect(governance)
        .transfer(recipient.address, ethers.parseEther("10"), 0);

      const balanceAfter = await ethers.provider.getBalance(recipient.address);
      expect(balanceAfter - balanceBefore).to.equal(ethers.parseEther("10"));
    });

    it("should reduce bucket balance", async function () {
      const { treasury, governance, recipient } = await loadFixture(
        deployTreasuryFixture,
      );

      const balanceBefore = await treasury.getBalance(0);

      await treasury
        .connect(governance)
        .transfer(recipient.address, ethers.parseEther("10"), 0);

      const balanceAfter = await treasury.getBalance(0);
      expect(balanceBefore - balanceAfter).to.equal(ethers.parseEther("10"));
    });

    it("should emit FundsTransferred event", async function () {
      const { treasury, governance, recipient } = await loadFixture(
        deployTreasuryFixture,
      );

      await expect(
        treasury
          .connect(governance)
          .transfer(recipient.address, ethers.parseEther("10"), 0),
      ).to.emit(treasury, "FundsTransferred");
    });

    it("should revert if insufficient funds", async function () {
      const { treasury, governance, recipient } = await loadFixture(
        deployTreasuryFixture,
      );

      await expect(
        treasury
          .connect(governance)
          .transfer(recipient.address, ethers.parseEther("1000"), 0),
      ).to.be.revertedWithCustomError(treasury, "InsufficientFunds");
    });

    it("should revert if not governance role", async function () {
      const { treasury, recipient } = await loadFixture(deployTreasuryFixture);
      const [, , , unauthorized] = await ethers.getSigners();

      await expect(
        treasury
          .connect(unauthorized)
          .transfer(recipient.address, ethers.parseEther("1"), 0),
      ).to.be.reverted;
    });

    it("should revert on zero address", async function () {
      const { treasury, governance } = await loadFixture(deployTreasuryFixture);

      await expect(
        treasury
          .connect(governance)
          .transfer(ethers.ZeroAddress, ethers.parseEther("10"), 0),
      ).to.be.revertedWithCustomError(treasury, "ZeroAddress");
    });

    it("should revert on zero amount", async function () {
      const { treasury, governance, recipient } = await loadFixture(
        deployTreasuryFixture,
      );

      await expect(
        treasury.connect(governance).transfer(recipient.address, 0, 0),
      ).to.be.revertedWithCustomError(treasury, "ZeroAmount");
    });
  });

  describe("Balance Queries", function () {
    it("should return correct bucket balances", async function () {
      const { treasury } = await loadFixture(deployTreasuryFixture);

      expect(await treasury.getBalance(0)).to.equal(ethers.parseEther("100"));
      expect(await treasury.getBalance(1)).to.equal(ethers.parseEther("50"));
      expect(await treasury.getBalance(2)).to.equal(ethers.parseEther("20"));
    });

    it("should return correct total balance", async function () {
      const { treasury } = await loadFixture(deployTreasuryFixture);

      expect(await treasury.getTotalBalance()).to.equal(
        ethers.parseEther("170"),
      );
    });
  });
});
