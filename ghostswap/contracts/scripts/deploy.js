const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const Factory = await hre.ethers.getContractFactory("GhostSwapRouter");
  const router = await Factory.deploy();
  await router.waitForDeployment();

  const address = await router.getAddress();
  console.log("GhostSwapRouter deployed to:", address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
