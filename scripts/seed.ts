import { ethers } from "hardhat";

async function main() {
  const [deployer, member1, member2, member3, member4, member5] =
    await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("CryptoVentures DAO - Seeding Test Data");
  console.log("=".repeat(60));

  const governanceAddress = process.env.GOVERNANCE_ADDRESS;
  const treasuryAddress = process.env.TREASURY_ADDRESS;

  if (!governanceAddress || !treasuryAddress) {
    console.log(
      "\nNo contract addresses provided. Using fresh deployment...\n",
    );

    const GovernanceConfig =
      await ethers.getContractFactory("GovernanceConfig");
    const config = await GovernanceConfig.deploy(deployer.address);
    await config.waitForDeployment();

    const TimelockController =
      await ethers.getContractFactory("TimelockController");
    const timelock = await TimelockController.deploy(
      deployer.address,
      deployer.address,
    );
    await timelock.waitForDeployment();

    const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
    const treasury = await TreasuryVault.deploy(deployer.address);
    await treasury.waitForDeployment();

    const GovernanceCore = await ethers.getContractFactory("GovernanceCore");
    const governance = await GovernanceCore.deploy(
      deployer.address,
      await config.getAddress(),
      await timelock.getAddress(),
      await treasury.getAddress(),
    );
    await governance.waitForDeployment();

    const GOVERNANCE_ROLE = ethers.keccak256(
      ethers.toUtf8Bytes("GOVERNANCE_ROLE"),
    );
    const EXECUTOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("EXECUTOR_ROLE"));

    await timelock.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await treasury.grantRole(GOVERNANCE_ROLE, await governance.getAddress());
    await governance.grantRole(EXECUTOR_ROLE, deployer.address);

    console.log(`GovernanceCore: ${await governance.getAddress()}`);
    console.log(`TreasuryVault: ${await treasury.getAddress()}`);

    await seedData(governance, treasury, deployer, [
      member1,
      member2,
      member3,
      member4,
      member5,
    ]);
    return;
  }

  const governance = await ethers.getContractAt(
    "GovernanceCore",
    governanceAddress,
  );
  const treasury = await ethers.getContractAt("TreasuryVault", treasuryAddress);

  await seedData(governance, treasury, deployer, [
    member1,
    member2,
    member3,
    member4,
    member5,
  ]);
}

async function seedData(
  governance: any,
  treasury: any,
  deployer: any,
  members: any[],
) {
  console.log("\n[1/5] Depositing stakes from members...");

  const stakes = [
    { member: deployer, amount: ethers.parseEther("100") },
    { member: members[0], amount: ethers.parseEther("50") },
    { member: members[1], amount: ethers.parseEther("25") },
    { member: members[2], amount: ethers.parseEther("10") },
    { member: members[3], amount: ethers.parseEther("5") },
  ];

  for (const { member, amount } of stakes) {
    if (!member) continue;
    await governance.connect(member).deposit({ value: amount });
    console.log(
      `  - ${member.address.slice(0, 10)}... staked ${ethers.formatEther(amount)} ETH`,
    );
  }

  console.log("\n[2/5] Funding treasury buckets...");

  await treasury.deposit(0, { value: ethers.parseEther("100") });
  console.log("  - HIGH_CONVICTION: 100 ETH");

  await treasury.deposit(1, { value: ethers.parseEther("50") });
  console.log("  - EXPERIMENTAL: 50 ETH");

  await treasury.deposit(2, { value: ethers.parseEther("20") });
  console.log("  - OPERATIONAL: 20 ETH");

  console.log("\n[3/5] Creating sample proposals...");

  const ONE_DAY = 86400;
  const THREE_DAYS = 3 * ONE_DAY;
  const TWO_DAYS = 2 * ONE_DAY;

  await governance.createProposal(
    members[0]?.address || deployer.address,
    ethers.parseEther("10"),
    0,
    "High-conviction investment in Protocol X - Strategic partnership opportunity",
    THREE_DAYS,
  );
  console.log("  - Proposal #1: HIGH_CONVICTION (10 ETH)");

  await governance.createProposal(
    members[1]?.address || deployer.address,
    ethers.parseEther("5"),
    1,
    "Experimental allocation to DeFi yield strategy",
    TWO_DAYS,
  );
  console.log("  - Proposal #2: EXPERIMENTAL (5 ETH)");

  await governance.createProposal(
    members[2]?.address || deployer.address,
    ethers.parseEther("1"),
    2,
    "Operational expense for infrastructure upgrade",
    ONE_DAY,
  );
  console.log("  - Proposal #3: OPERATIONAL (1 ETH)");

  console.log("\n[4/5] Casting votes on proposals...");

  await governance.castVote(1, 1);
  console.log("  - Deployer voted FOR on Proposal #1");

  if (members[0]) {
    await governance.connect(members[0]).castVote(1, 1);
    console.log("  - Member1 voted FOR on Proposal #1");
  }

  if (members[1]) {
    await governance.connect(members[1]).castVote(1, 0);
    console.log("  - Member2 voted AGAINST on Proposal #1");
  }

  await governance.castVote(2, 1);
  console.log("  - Deployer voted FOR on Proposal #2");

  console.log("\n[5/5] Setting up delegations...");

  if (members[3]) {
    await governance.connect(members[3]).delegate(deployer.address);
    console.log(`  - Member4 delegated to Deployer`);
  }

  console.log("\n" + "=".repeat(60));
  console.log("SEEDING COMPLETE");
  console.log("=".repeat(60));

  const totalStaked = await governance.getTotalStaked();
  const proposalCount = await governance.proposalCount();

  console.log(`\nDAO State:`);
  console.log(`  Total Staked: ${ethers.formatEther(totalStaked)} ETH`);
  console.log(`  Total Proposals: ${proposalCount}`);
  console.log(
    `  Treasury HIGH_CONVICTION: ${ethers.formatEther(await treasury.getBalance(0))} ETH`,
  );
  console.log(
    `  Treasury EXPERIMENTAL: ${ethers.formatEther(await treasury.getBalance(1))} ETH`,
  );
  console.log(
    `  Treasury OPERATIONAL: ${ethers.formatEther(await treasury.getBalance(2))} ETH`,
  );
  console.log("\n" + "=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
