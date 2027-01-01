// Devnet only. Pass key file paths via environment, never key material.
import { readFileSync } from "node:fs";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { ADMIN, GENESIS, addresses, ix, u64 } from "./chain.js";
const load = (path) =>
  Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))),
  );
const admin = load(process.env.SPROUT_ADMIN);
if (!admin.publicKey.equals(ADMIN)) throw Error("Unexpected test market admin");
const rpc = new Connection("https://api.devnet.solana.com", "confirmed");
if ((await rpc.getGenesisHash()) !== GENESIS) throw Error("Expected Devnet");
const [action, arg, arg2] = process.argv.slice(2);
const a = addresses(ADMIN);
const signers = [admin];
const transaction = new Transaction();
const usd = (n) => {
  if (!/^[1-9][0-9]{0,6}$/.test(n))
    throw Error("Use whole positive test dollars");
  return u64(BigInt(n) * 1000000n);
};
switch (action) {
  case "initialize":
    transaction.add(
      await ix(action, a, new PublicKey(arg).toBuffer(), u64(arg2)),
    );
    break;
  case "enroll":
    transaction.add(await ix(action, a), await ix("approve", a, 1));
    break;
  case "approve":
  case "revoke":
    transaction.add(
      await ix(
        "approve",
        addresses(new PublicKey(arg)),
        Number(action === "approve"),
      ),
    );
    break;
  case "pause":
  case "resume":
    transaction.add(await ix("pause", a, Number(action === "pause")));
    break;
  case "invest":
    transaction.add(await ix(action, a, usd(arg)));
    break;
  case "seed":
    transaction.add(await ix(action, a, usd(arg), usd(arg2)));
    break;
  case "release":
  case "settle": {
    const reviewer = load(process.env.SPROUT_REVIEWER);
    signers.push(reviewer);
    if (action === "release" && !/^[1-4]$/.test(arg))
      throw Error("Use milestone 1 to 4");
    transaction.add(
      await ix(
        action,
        { ...a, reviewer: reviewer.publicKey },
        action === "release" ? Number(arg) : usd(arg),
      ),
    );
    break;
  }
  default:
    throw Error("See DEVNET.md for commands");
}
console.log(
  await sendAndConfirmTransaction(rpc, transaction, signers, {
    commitment: "confirmed",
  }),
);
