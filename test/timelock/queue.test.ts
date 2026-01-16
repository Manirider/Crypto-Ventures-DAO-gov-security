import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Timelock Queue", function () {
  async function deployTimelockFixture() {
    const [admin, governance] = await ethers.getSigners();

    const TimelockController =
      await ethers.getContractFactory("TimelockController");
    const timelock = await TimelockController.deploy(
      admin.address,
      governance.address,
    );

    return { timelock, admin, governance };
  }

  describe("Queue Operation", function () {
    it("should queue an operation with correct delay", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      const delay = 86400;
      await timelock.connect(governance).queue(1, delay);

      const executeTime = await timelock.getExecuteTime(1);
      const currentTime = (await ethers.provider.getBlock("latest"))!.timestamp;

      expect(executeTime).to.equal(currentTime + delay);
    });

    it("should emit OperationQueued event", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await expect(timelock.connect(governance).queue(1, 86400)).to.emit(
        timelock,
        "OperationQueued",
      );
    });

    it("should revert if delay too short", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await expect(
        timelock.connect(governance).queue(1, 100),
      ).to.be.revertedWithCustomError(timelock, "InvalidDuration");
    });

    it("should revert if delay too long", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await expect(
        timelock.connect(governance).queue(1, 40 * 86400),
      ).to.be.revertedWithCustomError(timelock, "InvalidDuration");
    });

    it("should prevent double queuing", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);

      await expect(
        timelock.connect(governance).queue(1, 86400),
      ).to.be.revertedWithCustomError(timelock, "TimelockAlreadyQueued");
    });

    it("should revert if caller lacks GOVERNANCE_ROLE", async function () {
      const { timelock } = await loadFixture(deployTimelockFixture);
      const [, , unauthorized] = await ethers.getSigners();

      await expect(timelock.connect(unauthorized).queue(1, 86400)).to.be
        .reverted;
    });
  });

  describe("Ready Check", function () {
    it("should return false before delay expires", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);

      expect(await timelock.isReady(1)).to.be.false;
    });

    it("should return true after delay expires", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);

      await time.increase(86401);

      expect(await timelock.isReady(1)).to.be.true;
    });

    it("should return false for non-queued proposal", async function () {
      const { timelock } = await loadFixture(deployTimelockFixture);

      expect(await timelock.isReady(999)).to.be.false;
    });
  });
});
