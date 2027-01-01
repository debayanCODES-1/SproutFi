import { Connection, Transaction, PublicKey } from "@solana/web3.js";
import { addresses, PROGRAM, ADMIN, GENESIS, ix, u64 } from "./chain.js";
import { Buffer } from "buffer";

const rpc = new Connection("https://api.devnet.solana.com", {
  commitment: "confirmed",
  disableRetryOnRateLimit: true,
});
const explorer = "https://explorer.solana.com/";
const fmt = (n) =>
  (Number(n) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 });
export async function lab(root, wallet) {
  const message = (s) => {
    root.textContent = s;
  };
  message("Checking Solana Devnet…");
  try {
    if ((await rpc.getGenesisHash()) !== GENESIS) throw Error();
    const key = wallet?.publicKey;
    const accounts = addresses(key ? new PublicKey(key.toString()) : ADMIN);
    const { market, member, balance, shares } = accounts;
    const [program, state, profile, cash, position] =
      await rpc.getMultipleAccountsInfo([
        PROGRAM,
        market,
        member,
        balance,
        shares,
      ]);
    if (!program?.executable || !state) {
      root.innerHTML =
        '<p>Deployment pending. The test market is offline. No wallet action is needed.</p><a href="' +
        explorer +
        "address/" +
        PROGRAM +
        '?cluster=devnet" target="_blank" rel="noopener">Check program on Explorer ↗</a>';
      return;
    }
    if (!state.owner.equals(PROGRAM) || state.data.length !== 118)
      throw Error();
    const d = state.data;
    root.innerHTML =
      "<p>Forma Robotics · Test market<br>" +
      fmt(d.readBigUInt64LE(80)) +
      " test USD raised · " +
      d.readUInt16LE(112) +
      " holders</p>";
    if (!key) {
      root.innerHTML +=
        '<button class="primary" data-view="wallet">Connect Phantom</button>';
      return;
    }
    if (profile)
      root.innerHTML +=
        "<p>" +
        fmt(cash?.data.readBigUInt64LE(64) ?? 0n) +
        " test USD · " +
        fmt(position.data.readBigUInt64LE(64)) +
        " shares</p>";
    if (d[115]) {
      root.innerHTML += "<p>Market paused.</p>";
      return;
    }
    const action = (name, label, ...args) => {
      const b = document.createElement("button");
      b.className = "primary";
      b.textContent = label;
      b.onclick = async () => {
        if (
          !confirm(
            label +
              " on Solana Devnet? You pay test SOL fees. Enrollment also pays account rent.",
          )
        )
          return;
        root.querySelectorAll("button").forEach((btn) => (btn.disabled = true));
        const p = document.createElement("p");
        root.append(p);
        try {
          const block = await rpc.getLatestBlockhash();
          const tx = new Transaction({ feePayer: accounts.user, ...block }).add(
            await ix(name, accounts, ...args),
          );
          if (wallet.publicKey?.toString() !== accounts.user.toString())
            throw Error();
          const signed = await wallet.signTransaction(tx);
          const sig = await rpc.sendRawTransaction(signed.serialize());
          p.innerHTML =
            '<a target="_blank" rel="noopener" href="' +
            explorer +
            "tx/" +
            sig +
            '?cluster=devnet">Submitted · View transaction ↗</a>';
          const result = await rpc.confirmTransaction(
            { ...block, signature: sig },
            "confirmed",
          );
          if (result.value.err) throw Error();
          p.prepend("Confirmed. ");
        } catch {
          p.append(" Unable to confirm. Check Explorer before retrying.");
        }
        root.insertAdjacentHTML(
          "beforeend",
          '<button data-view="devnet">Refresh balances</button>',
        );
      };
      root.append(b);
    };
    if (!profile) {
      if (d[116]) {
        root.innerHTML += "<p>Market closed.</p>";
        return;
      }
      action("enroll", "Enroll for 1,000 test USD");
      return;
    }
    if (!profile.data[72]) {
      root.innerHTML +=
        "<p>Waiting for the market administrator to approve this wallet.</p>";
      return;
    }
    if (d[116]) {
      if (position.data.readBigUInt64LE(64))
        action("redeem", "Redeem all test shares");
      else root.innerHTML += "<p>Market settled.</p>";
      return;
    }
    if (!d[114] && cash && cash.data.readBigUInt64LE(64) >= 100000000n)
      action("invest", "Invest 100 test USD", u64(100000000));
    if (BigInt(Math.floor(Date.now() / 1000)) >= d.readBigInt64LE(72)) {
      const x = d.readBigUInt64LE(96),
        y = d.readBigUInt64LE(104),
        input = 10000000n;
      for (const buy of [true, false]) {
        const out = buy ? (y * input) / (x + input) : (x * input) / (y + input);
        const min = (out * 99n) / 100n;
        if (
          min > 0n &&
          (buy ? cash : position)?.data.readBigUInt64LE(64) >= input
        )
          action(
            "swap",
            "Swap 10 " +
              (buy ? "test USD" : "shares") +
              " for ≥ " +
              fmt(min) +
              (buy ? " shares" : " test USD"),
            Number(buy),
            u64(input),
            u64(min),
          );
      }
    }
    if (!root.querySelector("button"))
      root.innerHTML +=
        "<p>No actions available for this balance and market phase.</p>";
  } catch {
    message(
      "Devnet is unreachable or returned unexpected data. No transaction requested.",
    );
  }
}
