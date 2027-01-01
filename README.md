## SproutFi web demo

Run `npm ci` and `npm run dev` with Node.js 24. Use `npm run build` to generate the static site in `dist/` and `npm run preview` to preview it.

The explorer uses fictional listings and a sample $100 minimum. Bookmarks and simulated allocations stay in browser storage across wallet changes. Connecting Phantom is optional and only displays a public address. The architecture below is a proposal. This repository does not implement on-chain programs, identity checks or investment transactions.

<div align="center">

<!-- 3D Isometric Animated SVG Hero Banner -->
<img src="./assets/sproutfi-3d-banner.svg" alt="SproutFi 3D Solana Architecture" width="100%" />

<br />

<!-- 3D-Styled Status & Tech Badges -->
<p>
  <a href="#-architecture-explorer"><img src="https://shields.io" alt="Solana Token-2022" /></a>
  <a href="#-smart-contract-inspector"><img src="https://shields.io" alt="Anchor Framework" /></a>
  <a href="#-dual-rail-compliance"><img src="https://shields.io" alt="Transfer Hooks" /></a>
  <a href="#-quickstart-walkthrough"><img src="https://shields.io" alt="Minimum Ticket" /></a>
</p>

<!-- Animated Typing Terminal SVG -->
<a href="#-quickstart-walkthrough">
  <img src="https://demolab.com" alt="Animated CLI Walkthrough" />
</a>

<br />

[**Explore Smart Contracts**](#-interactive-smart-contract-inspector) • [**Dual-Rail Legal Model**](#-dual-rail-compliance-architecture) • [**Quickstart Setup**](#-quickstart-walkthrough) • [**Cap-Table Indexer**](#-off-chain-indexer--founder-portal)

</div>

---

## 🌱 Why SproutFi?

Early-stage investors face two broken choices: get locked out of high-growth **Series A startups** due to \$50k+ minimums, or get trapped in **5–10 year illiquid SPVs** with zero transparency.

| Pain Point | Legacy Platforms (Republic / PreStocks) | 🌱 SproutFi Protocol |
| :--- | :--- | :--- |
| **Secondary Liquidity** | 1-year lockups + thin bulletin boards | **Built-in Permissioned AMM (`x * y = k`)** with Transfer Hook KYC |
| **Cap-Table Bloat** | Thousands of raw wallets scare Series B VCs | **On-chain beneficial-owner caps** + unified SPV wrapper |
| **Post-Investment Blindness** | Infrequent manual PDF emails | **Milestone Escrow Tranches** unlocked via verified KPIs |
| **Cross-Border Compliance** | Single-jurisdiction or synthetic derivatives | **Dual-Rail Architecture** (Global USDC + SEBI/INR Domestic Ledger) |

---

## 🧊 Interactive Smart Contract Inspector

Click any contract module below to inspect its **PDAs, Token-2022 Extensions, and Instruction Flows**:

<details open>
<summary><b>1. <code>spv_token_hook</code> — Token-2022 Transfer Hook & Cap-Table Guard</b></summary>
<br />

Enforces securities compliance at the protocol level on **every** wallet-to-wallet transfer and AMM swap via `spl-transfer-hook-interface`.

- **Enabled Token-2022 Extensions:**
  - `TransferHook`: Invokes `execute` via CPI on every `transfer_checked`.
  - `DefaultAccountState::Frozen`: Prevents unverified wallets from receiving shares until thawed by compliance.
  - `PermanentDelegate`: Assigns the SPV Trustee Squads Multisig authority for M&A/IPO redemptions.
  - `MetadataPointer`: Anchors immutable IPFS hashes of the signed SPV Operating Agreement.
- **Dynamic `ExtraAccountMetaList` Resolution:**
  ```text
  Seeds: [b"extra-account-metas", mint.key().as_ref()]
   ├── [0] spv_config PDA      (lockup_end_ts, max_holders, is_paused)
   ├── [1] kyc_registry ID     (cross-program verification target)
   ├── [2] sender_passport     ([b"passport", source_owner])
   └── [3] receiver_passport   ([b"passport", destination_owner])


