// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title GhostSwapRouter — MVP mock router (no real DEX integration)
contract GhostSwapRouter {
    event SwapExecuted(address indexed user, uint256 amountIn, uint256 amountOut);

    /// @notice Mock swap: emits SwapExecuted without moving tokens (MVP).
    function swap(address tokenIn, address tokenOut, uint256 amount) external {
        require(amount > 0, "GhostSwap: amount");
        require(tokenIn != address(0) && tokenOut != address(0), "GhostSwap: addr");

        // naive mock: fixed "output" proportional to input
        uint256 amountOut = (amount * 997) / 1000;
        emit SwapExecuted(msg.sender, amount, amountOut);

        // Token transfers intentionally omitted for hackathon MVP.
    }
}
