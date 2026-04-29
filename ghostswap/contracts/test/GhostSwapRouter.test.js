const { expect } = require("chai");
const hre = require("hardhat");

describe("GhostSwapRouter", function () {
  it("emits SwapExecuted", async function () {
    const [user] = await hre.ethers.getSigners();
    const Router = await hre.ethers.getContractFactory("GhostSwapRouter");
    const router = await Router.deploy();

    const tokenIn = hre.ethers.Wallet.createRandom().address;
    const tokenOut = hre.ethers.Wallet.createRandom().address;
    const amount = 1_000_000n;

    await expect(router.connect(user).swap(tokenIn, tokenOut, amount))
      .to.emit(router, "SwapExecuted")
      .withArgs(user.address, amount, (amount * 997n) / 1000n);
  });
});
