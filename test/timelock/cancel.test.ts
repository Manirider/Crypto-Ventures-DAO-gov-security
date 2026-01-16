import { ethers } from "hardhat";
import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("Timelock Cancel", function () {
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

  describe("Cancel Operation", function () {
    it("should allow guardian to cancel queued operation", async function () {
      const { timelock, admin, governance } = await loadFixture(
        deployTimelockFixture,
      );

      await timelock.connect(governance).queue(1, 86400);
      expect(await timelock.isQueued(1)).to.be.true;

      await timelock.connect(admin).cancel(1);

      expect(await timelock.isQueued(1)).to.be.false;
    });

    it("should emit OperationCancelled event", async function () {
      const { timelock, admin, governance } = await loadFixture(
        deployTimelockFixture,
      );

      await timelock.connect(governance).queue(1, 86400);

      await expect(timelock.connect(admin).cancel(1)).to.emit(
        timelock,
        "OperationCancelled",
      );
    });

    it("should revert if not queued", async function () {
      const { timelock, admin } = await loadFixture(deployTimelockFixture);

      await expect(
        timelock.connect(admin).cancel(999),
      ).to.be.revertedWithCustomError(timelock, "TimelockNotQueued");
    });

    it("should revert if already executed", async function () {
      const { timelock, admin, governance } = await loadFixture(
        deployTimelockFixture,
      );

      await timelock.connect(governance).queue(1, 86400);
      await time.increase(86401);
      await timelock.connect(governance).execute(1);

      await expect(
        timelock.connect(admin).cancel(1),
      ).to.be.revertedWithCustomError(timelock, "ProposalAlreadyExecuted");
    });

    it("should revert if already cancelled", async function () {
      const { timelock, admin, governance } = await loadFixture(
        deployTimelockFixture,
      );

      await timelock.connect(governance).queue(1, 86400);
      await timelock.connect(admin).cancel(1);

      await expect(
        timelock.connect(admin).cancel(1),
      ).to.be.revertedWithCustomError(timelock, "ProposalAlreadyCancelled");
    });

    it("should revert if non-guardian tries to cancel", async function () {
      const { timelock, governance } = await loadFixture(deployTimelockFixture);
      const [, , unauthorized] = await ethers.getSigners();

      await timelock.connect(governance).queue(1, 86400);

      await expect(timelock.connect(unauthorized).cancel(1)).to.be.reverted;
    });
  });
});
