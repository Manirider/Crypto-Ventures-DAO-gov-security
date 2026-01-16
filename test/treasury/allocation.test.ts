import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Treasury Allocation", function () {
  async function deployTreasuryFixture() {
    const [admin] = await ethers.getSigners();

    const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
    const treasury = await TreasuryVault.deploy(admin.address);

    const TreasuryAllocator =
      await ethers.getContractFactory("TreasuryAllocator");
    const allocator = await TreasuryAllocator.deploy(
      await treasury.getAddress(),
    );

    return { treasury, allocator, admin };
  }

  describe("Bucket Configuration", function () {
    it("should have correct default limits", async function () {
      const { treasury } = await loadFixture(deployTreasuryFixture);

      expect(await treasury.getAllocationLimit(0)).to.equal(
        ethers.parseEther("1000"),
      );
      expect(await treasury.getAllocationLimit(1)).to.equal(
        ethers.parseEther("500"),
      );
      expect(await treasury.getAllocationLimit(2)).to.equal(
        ethers.parseEther("100"),
      );
    });

    it("should allow admin to update bucket config", async function () {
      const { treasury, admin } = await loadFixture(deployTreasuryFixture);

      await treasury
        .connect(admin)
        .setBucketConfig(0, ethers.parseEther("2000"), ethers.parseEther("20"));

      expect(await treasury.getAllocationLimit(0)).to.equal(
        ethers.parseEther("2000"),
      );
    });

    it("should emit AllocationUpdated event", async function () {
      const { treasury, admin } = await loadFixture(deployTreasuryFixture);

      await expect(
        treasury
          .connect(admin)
          .setBucketConfig(
            0,
            ethers.parseEther("2000"),
            ethers.parseEther("20"),
          ),
      ).to.emit(treasury, "AllocationUpdated");
    });
  });

  describe("Pause Functionality", function () {
    it("should allow guardian to pause", async function () {
      const { treasury, admin } = await loadFixture(deployTreasuryFixture);

      await treasury.connect(admin).pause();

      await expect(
        treasury.deposit(0, { value: ethers.parseEther("10") }),
      ).to.be.revertedWithCustomError(treasury, "EnforcedPause");
    });

    it("should allow guardian to unpause", async function () {
      const { treasury, admin } = await loadFixture(deployTreasuryFixture);

      await treasury.connect(admin).pause();
      await treasury.connect(admin).unpause();

      await expect(treasury.deposit(0, { value: ethers.parseEther("10") })).to
        .not.be.reverted;
    });
  });
});
