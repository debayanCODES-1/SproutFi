import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
} from "@solana/web3.js";
import { Buffer } from "buffer";
export const PROGRAM = new PublicKey(
  "E4qWRQewZZJf3UjRXV7eoa5asLnhEa1DYzjF3xpurQQA",
);
export const ADMIN = new PublicKey(
  "Do8vNC771TeJHnyKUzMRdJ7ByxXMsu5HcQC3wXHR9EKS",
);
export const GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const token = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
function derive(name, ...keys) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(name), ...keys.map((k) => k.toBuffer())],
    PROGRAM,
  )[0];
}
export function addresses(user, admin = ADMIN) {
  const market = derive("market", admin);
  return {
    admin,
    user,
    market,
    token,
    system: SystemProgram.programId,
    ...Object.fromEntries(
      ["cash", "equity", "vault"].map((k) => [k, derive(k, market)]),
    ),
    ...Object.fromEntries(
      ["balance", "member", "shares"].map((k) => [k, derive(k, market, user)]),
    ),
  };
}
const trade = "user! market+ member cash equity+ vault+ balance+ shares+ token";
const govern = "admin! reviewer! market+ cash vault+ balance+ token";
const layouts = {
  initialize: "admin!+ market+ cash+ equity+ vault+ token system",
  enroll: "user!+ market member+ cash+ equity balance+ shares+ token system",
  approve: "admin! market member+",
  pause: "admin! market+",
  invest: trade,
  seed: trade,
  swap: trade,
  redeem: trade,
  release: govern,
  settle: govern,
};
export function u64(n) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
}
export async function ix(name, accounts, ...args) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    Buffer.from("global:" + name),
  );
  const keys = layouts[name]
    .split(" ")
    .map((k) => ({
      pubkey: accounts[k.replace(/[!+]/g, "")],
      isSigner: k.includes("!"),
      isWritable: k.includes("+"),
    }));
  return new TransactionInstruction({
    keys,
    programId: PROGRAM,
    data: Buffer.concat([
      Buffer.from(hash).subarray(0, 8),
      ...args.map((a) => (typeof a === "number" ? Buffer.from([a]) : a)),
    ]),
  });
}
