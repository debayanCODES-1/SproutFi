# SproutFi Devnet lab

The public explorer uses local fictional allocations. The lab is a separate single-market experiment with no investment value. It queries Devnet before offering actions. A pending screen means the executable or market account is absent.

## Verify

Use Node 24, Rust and Agave 3.1.8. Run `npm ci`, `npm run build`, `cargo test --lib` and `cargo build-sbf --manifest-path programs/sprout/Cargo.toml`. The Program workflow runs these checks and starts a fresh local validator with the compiled program. See tests/validator.js for the complete lifecycle and rejection cases.

## Provision the test market

Use only Devnet keypairs outside this repository. The first deployment requires the program keypair matching Anchor.toml. The admin must match ADMIN in chain.js. For independent deployments replace these public identifiers consistently in Anchor.toml, lib.rs, chain.js and the validator workflow before rebuilding. Keep all secret files out of git and the frontend.

1. Set SPROUT_ADMIN to the local path of the funded Devnet admin keypair. Use `solana program deploy --url devnet --keypair "$SPROUT_ADMIN" --program-id "$PROGRAM_KEYPAIR" target/deploy/sprout.so`. Check the returned address against chain.js.
2. Run `node admin.js initialize REVIEWER_PUBLIC_KEY UNLOCK_UNIX_SECONDS` once. Use a different reviewer key. The unlock time applies to pool trading. Run `node admin.js enroll` to enroll the admin and mint the one-time test balance.
3. Run `node admin.js invest 200` then `node admin.js seed 100 100` after unlock. The seed consumes 100 mock dollars and burns 100 shares into a virtual share reserve. The pool has no liquidity withdrawal function.
4. Participants connect Phantom on Devnet and enroll. Use `node admin.js approve WALLET_PUBLIC_KEY` or `revoke` after manual review. This flag is not identity verification. Use `pause` and `resume` for emergencies. Both pause and revocation block redemption too.
5. For the test harness set SPROUT_REVIEWER to the reviewer keypair path on a trusted test machine. Use `node admin.js release 1` through `release 4` in order. The first release closes primary subscriptions. Review is manual. `node admin.js settle 75` adds 75 mock dollars, ends trading and enables pro rata redemption of the vault. Settlement includes unspent escrow and pool cash. Two signatures are required for release and settlement. This harness does not implement independent signer infrastructure.

## Limits

Each enrolled wallet gets 1,000 mock Token-2022 credits once. Shares occupy program-controlled per-wallet token accounts. Trading burns and issues shares against the market reserves. There is no standalone transfer hook or peer-to-peer transfer instruction. The 100-holder limit counts wallets. The test market accepts no external stablecoin, issues no legal rights and has no automated KYC, oracle, INR ledger or production multisig. No audit has been performed. Never use this build for real assets.
