import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Timelock Execute", function () {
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

  describe("Execute Operation", function () {
    it("should execute after delay expires", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86401);

      await expect(timelock.connect(governance).execute(1)).to.not.be.reverted;
    });

    it("should emit OperationExecuted event", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86401);

      await expect(timelock.connect(governance).execute(1)).to.emit(
        timelock,
        "OperationExecuted",
      );
    });

    it("should revert if delay not expired", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);

      await expect(
        timelock.connect(governance).execute(1),
      ).to.be.revertedWithCustomError(timelock, "TimelockNotReady");
    });

    it("should revert if not queued", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await expect(
        timelock.connect(governance).execute(999),
      ).to.be.revertedWithCustomError(timelock, "TimelockNotQueued");
    });

    it("should revert if already executed", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86401);
      await timelock.connect(governance).execute(1);

      await expect(
        timelock.connect(governance).execute(1),
      ).to.be.revertedWithCustomError(timelock, "ProposalAlreadyExecuted");
    });

    it("should revert if cancelled", async function () {
      const { timelock, admin, governance } = await loadFixture(
        deployTimelockFixture,
      );

      await timelock.connect(governance).queue(1, 86400);
      await timelock.connect(admin).cancel(1);
      await time.increase(86401);

      await expect(
        timelock.connect(governance).execute(1),
      ).to.be.revertedWithCustomError(timelock, "ProposalAlreadyCancelled");
    });
  });

  describe("Grace Period", function () {
    it("should allow execution within grace period", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86400 + 86400);

      await expect(timelock.connect(governance).execute(1)).to.not.be.reverted;
    });

    it("should revert after grace period expires", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86400 + 14 * 86400 + 1);

      await expect(
        timelock.connect(governance).execute(1),
      ).to.be.revertedWithCustomError(timelock, "TimelockExpired");
    });
  });
});
