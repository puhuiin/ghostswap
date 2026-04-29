import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  if (!deployer) {
    throw new Error("No deployer signer was found.");
  }

  const factory = await ethers.getContractFactory("SketchMinter");
  const contract = await factory.deploy(deployer.address);

  await contract.waitForDeployment();

  console.log("SketchMinter deployed to:", await contract.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
