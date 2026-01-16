import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Treasury Deposit", function () {
  async function deployTreasuryFixture() {
    const [admin, depositor] = await ethers.getSigners();

    const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
    const treasury = await TreasuryVault.deploy(admin.address);

    return { treasury, admin, depositor };
  }

  describe("Bucket Deposits", function () {
    it("should accept deposits to HIGH_CONVICTION bucket", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await treasury
        .connect(depositor)
        .deposit(0, { value: ethers.parseEther("10") });

      expect(await treasury.getBalance(0)).to.equal(ethers.parseEther("10"));
    });

    it("should accept deposits to EXPERIMENTAL bucket", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await treasury
        .connect(depositor)
        .deposit(1, { value: ethers.parseEther("5") });

      expect(await treasury.getBalance(1)).to.equal(ethers.parseEther("5"));
    });

    it("should accept deposits to OPERATIONAL bucket", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await treasury
        .connect(depositor)
        .deposit(2, { value: ethers.parseEther("2") });

      expect(await treasury.getBalance(2)).to.equal(ethers.parseEther("2"));
    });

    it("should emit FundsDeposited event", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await expect(
        treasury
          .connect(depositor)
          .deposit(0, { value: ethers.parseEther("10") }),
      ).to.emit(treasury, "FundsDeposited");
    });

    it("should revert on zero deposit", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await expect(
        treasury.connect(depositor).deposit(0, { value: 0 }),
      ).to.be.revertedWithCustomError(treasury, "ZeroAmount");
    });
  });

  describe("Allocation Limits", function () {
    it("should revert if exceeding bucket limit", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await expect(
        treasury
          .connect(depositor)
          .deposit(0, { value: ethers.parseEther("1001") }),
      ).to.be.revertedWithCustomError(treasury, "ExceedsBucketLimit");
    });
  });

  describe("Receive Function", function () {
    it("should accept ETH via receive and add to OPERATIONAL", async function () {
      const { treasury, depositor } = await loadFixture(deployTreasuryFixture);

      await depositor.sendTransaction({
        to: await treasury.getAddress(),
        value: ethers.parseEther("1"),
      });

      expect(await treasury.getBalance(2)).to.equal(ethers.parseEther("1"));
    });
  });
});
