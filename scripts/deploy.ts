import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("CryptoVentures DAO Governance System - Deployment");
  console.log("=".repeat(60));
  console.log(`Deployer: ${deployer.address}`);
  console.log(
    `Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`,
  );
  console.log("-".repeat(60));

  console.log("\n[1/4] Deploying GovernanceConfig...");
  const GovernanceConfig = await ethers.getContractFactory("GovernanceConfig");
  const config = await GovernanceConfig.deploy(deployer.address);
  await config.waitForDeployment();
  const configAddress = await config.getAddress();
  console.log(`  GovernanceConfig: ${configAddress}`);

  console.log("\n[2/4] Deploying TimelockController...");
  const TimelockController =
    await ethers.getContractFactory("TimelockController");
  const timelock = await TimelockController.deploy(
    deployer.address,
    deployer.address,
  );
  await timelock.waitForDeployment();
  const timelockAddress = await timelock.getAddress();
  console.log(`  TimelockController: ${timelockAddress}`);

  console.log("\n[3/4] Deploying TreasuryVault...");
  const TreasuryVault = await ethers.getContractFactory("TreasuryVault");
  const treasury = await TreasuryVault.deploy(deployer.address);
  await treasury.waitForDeployment();
  const treasuryAddress = await treasury.getAddress();
  console.log(`  TreasuryVault: ${treasuryAddress}`);

  console.log("\n[4/4] Deploying GovernanceCore...");
  const GovernanceCore = await ethers.getContractFactory("GovernanceCore");
  const governance = await GovernanceCore.deploy(
    deployer.address,
    configAddress,
    timelockAddress,
    treasuryAddress,
  );
  await governance.waitForDeployment();
  const governanceAddress = await governance.getAddress();
  console.log(`  GovernanceCore: ${governanceAddress}`);

  console.log("\n[5/5] Configuring roles and permissions...");

  const GOVERNANCE_ROLE = ethers.keccak256(
    ethers.toUtf8Bytes("GOVERNANCE_ROLE"),
  );
  const EXECUTOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("EXECUTOR_ROLE"));
  const PROPOSER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("PROPOSER_ROLE"));

  await timelock.grantRole(GOVERNANCE_ROLE, governanceAddress);
  console.log(
    "  - Granted GOVERNANCE_ROLE to GovernanceCore on TimelockController",
  );

  const GUARDIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("GUARDIAN_ROLE"));
  await timelock.grantRole(GUARDIAN_ROLE, governanceAddress);
  console.log(
    "  - Granted GUARDIAN_ROLE to GovernanceCore on TimelockController",
  );

  await treasury.grantRole(GOVERNANCE_ROLE, governanceAddress);
  console.log("  - Granted GOVERNANCE_ROLE to GovernanceCore on TreasuryVault");

  await governance.grantRole(EXECUTOR_ROLE, deployer.address);
  console.log("  - Granted EXECUTOR_ROLE to deployer on GovernanceCore");

  await governance.grantRole(PROPOSER_ROLE, deployer.address);
  console.log("  - Granted PROPOSER_ROLE to deployer on GovernanceCore");

  console.log("\n" + "=".repeat(60));
  console.log("DEPLOYMENT COMPLETE");
  console.log("=".repeat(60));
  console.log("\nContract Addresses:");
  console.log(`  GovernanceConfig:    ${configAddress}`);
  console.log(`  TimelockController:  ${timelockAddress}`);
  console.log(`  TreasuryVault:       ${treasuryAddress}`);
  console.log(`  GovernanceCore:      ${governanceAddress}`);
  console.log("\n" + "=".repeat(60));

  return {
    config: configAddress,
    timelock: timelockAddress,
    treasury: treasuryAddress,
    governance: governanceAddress,
  };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
