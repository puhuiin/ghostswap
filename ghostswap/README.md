# GhostSwap (MVP)

独立可运行的三件套：**Next.js 前端**、**Express 后端**（规则路由 + 模拟 TEE）、**Hardhat 合约**（mock `GhostSwapRouter`）。

## 目录结构

```text
ghostswap/
├── README.md                 # 本文件
├── scripts/
│   └── demo.mjs              # 命令行演示（路由 + TEE）
├── frontend/                 # Next.js + Tailwind + wagmi + viem
│   ├── src/app/              # 页面与 Provider
│   ├── src/config/wagmi.ts
│   ├── src/lib/intent.ts     # 意图解析
│   └── src/lib/api.ts        # 调用后端
├── backend/                  # Express
│   └── src/
│       ├── index.js          # /api/route、/api/execute
│       ├── routing/engine.js # 可替换为 ML 的路由模块
│       └── tee/executeInTEE.js
└── contracts/                # Hardhat + Solidity
    ├── contracts/GhostSwapRouter.sol
    └── scripts/deploy.js
```

## 数据流（前后端）

1. 用户在页面输入意图 → 解析 `tokenIn` / `tokenOut` / `amount`
2. `POST /api/route` → 返回 `route`、`estimatedGas`、`expectedOutput`
3. `POST /api/execute` → 传入路由结果 + 金额等 → 模拟 TEE → 返回 `proof`、`amountOut`、`logs`

## 环境要求

- Node.js 18+（内置 `fetch`，供 `demo.mjs` 使用）

## 安装与运行

各部分**独立安装依赖**，默认可在同一台机器并行开发。

### 1. 后端（端口 4000）

```bash
cd ghostswap/backend
npm install
npm run dev
```

健康检查：<http://localhost:4000/health>

### 2. 前端（端口 3005）

```bash
cd ghostswap/frontend
cp .env.example .env.local
npm install
npm run dev
```

浏览器打开：<http://localhost:3005>  
（可在 `.env.local` 中设置 `NEXT_PUBLIC_BACKEND_URL` 指向后端。）

### 3. 合约（Hardhat）

```bash
cd ghostswap/contracts
npm install
npx hardhat compile
npm test
```

本地链部署（需另开终端 `npx hardhat node`，再执行）：

```bash
npm run deploy:local
```

> MVP 合约仅 `emit SwapExecuted`，不连接真实 DEX；链上交互与前端解耦，可后续用 viem 接入。

## 命令行演示

在**已启动 backend** 的前提下：

```bash
cd ghostswap
node scripts/demo.mjs
```

可选：

```bash
set GHOSTSWAP_BACKEND_URL=http://127.0.0.1:4000
node scripts/demo.mjs
```

## API 示例

**路由**

```http
POST /api/route
Content-Type: application/json

{"tokenIn":"USDC","tokenOut":"ETH","amount":100}
```

**执行（模拟 TEE）**

```http
POST /api/execute
Content-Type: application/json

{"route":["Uniswap"],"estimatedGas":1740000,"expectedOutput":0.031,"tokenIn":"USDC","tokenOut":"ETH","amount":100}
```

响应包含：`maskedPreview`（执行前对外视图，路由与金额均已脱敏）、`receipt`（结算后可读的摘要）、`proof`（sha256 占位证明）。

## 技术说明（MVP）

- **AI 路由**：`backend/src/routing/engine.js` 内硬编码 DEX 报价与 gas，择优输出；后续可仅替换该模块。
- **TEE**：`executeInTEE` 对外日志中掩码敏感字段，并生成 sha256「执行证明」占位。
- **合约**：`swap(address,address,uint256)` 根据输入计算 mock `amountOut` 并触发事件。

## 许可证

MIT（示例项目，按需在仓库中补充 LICENSE。）
