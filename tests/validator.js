import {
  Connection,
  Keypair,
  Transaction,
  sendAndConfirmTransaction,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { ix, addresses, u64 } from "../chain.js";
import assert from "node:assert/strict";
const rpc = new Connection("http://127.0.0.1:8899", "confirmed");
const [admin, reviewer, buyer] = Array.from({ length: 3 }, () =>
  Keypair.generate(),
);
for (const k of [admin, buyer]) {
  const sig = await rpc.requestAirdrop(k.publicKey, 2e9);
  await rpc.confirmTransaction(sig, "confirmed");
}
const a = {
  ...addresses(admin.publicKey, admin.publicKey),
  reviewer: reviewer.publicKey,
};
const b = addresses(buyer.publicKey, admin.publicKey);
const usd = (n) => u64(n * 1e6);
let nonce = 0;
async function send(name, accounts, signers, ...args) {
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 + ++nonce }),
    await ix(name, accounts, ...args),
  );
  return sendAndConfirmTransaction(rpc, tx, signers, {
    commitment: "confirmed",
  });
}
async function denied(...args) {
  await assert.rejects(send(...args), (e) =>
    /custom program error|already in use/i.test(e.message),
  );
}
const amount = async (key) =>
  (await rpc.getTokenAccountBalance(key)).value.uiAmount;
await send("initialize", a, [admin], a.reviewer.toBuffer(), u64(0));
await send("enroll", a, [admin]);
await send("enroll", b, [buyer]);
await denied("enroll", b, [buyer]);
await denied("invest", b, [buyer], usd(100));
await send("approve", a, [admin], 1);
await send("approve", b, [admin], 1);
await denied("invest", b, [buyer], usd(99));
await send("invest", a, [admin], usd(200));
await send("invest", b, [buyer], usd(100));
assert.equal(await amount(b.shares), 100);
assert.equal(await amount(b.balance), 900);
assert.equal(await amount(a.vault), 300);
await send("pause", a, [admin], 1);
await denied("invest", b, [buyer], usd(100));
await send("pause", a, [admin], 0);
await send("seed", a, [admin], usd(100), usd(100));
await denied("swap", b, [buyer], 1, usd(100), usd(51));
await send("swap", b, [buyer], 1, usd(100), usd(50));
assert.equal(await amount(b.shares), 150);
await send("swap", b, [buyer], 0, usd(50), usd(100));
await denied("release", a, [admin, reviewer], 2);
await send("release", a, [admin, reviewer], 1);
assert.equal(await amount(a.vault), 325);
await denied("invest", b, [buyer], usd(100));
await send("settle", a, [admin, reviewer], usd(75));
await send("redeem", b, [buyer]);
assert.equal(await amount(b.shares), 0);
assert.equal(await amount(b.balance), 1100);
await send("redeem", a, [admin]);
assert.equal(await amount(a.vault), 0);
console.log("Validator lifecycle passed");
