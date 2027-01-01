import "@fontsource-variable/manrope";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import {
  createIcons,
  ArrowUpRight,
  ArrowRight,
  Wallet,
  Menu,
  ChevronDown,
  CirclePlay,
  X,
  Bookmark,
} from "lucide";
const $ = (s) => document.querySelector(s);
const icons = () =>
  createIcons({
    icons: {
      ArrowUpRight,
      ArrowRight,
      Wallet,
      Menu,
      ChevronDown,
      CirclePlay,
      X,
      Bookmark,
    },
  });
const companies = [
  [
    "Forma Robotics",
    "Robotics",
    "Adaptive humanoid robots for warehouse picking and sorting.",
    72,
    2,
  ],
  [
    "Helio Grid",
    "Clean energy",
    "Community solar farms with shared battery storage.",
    58,
    3,
  ],
  [
    "Orbital Labs",
    "Space tech",
    "Low-orbit satellites for mapping coastal change.",
    86,
    5,
  ],
  [
    "Dexter Motion",
    "Robotics",
    "Robotic hands for precision manufacturing.",
    48,
    4,
  ],
  [
    "Rayfield",
    "Clean energy",
    "Solar forecasting tools for utility operators.",
    66,
    2,
  ],
  [
    "Atlas Relay",
    "Space tech",
    "Satellite communications for remote field teams.",
    39,
    3,
  ],
];
const modal = $("dialog"),
  search = $("input"),
  sector = $("select"),
  filters = $("#filters");
const saved = JSON.parse(localStorage.sproutSaved || "{}"),
  holdings = JSON.parse(localStorage.sproutPortfolio || "{}");
const money = (n) => "$" + n.toLocaleString("en-US");
for (const name of new Set(companies.map((c) => c[1])))
  sector.add(new Option(name, name));
function cards() {
  $("#cards").innerHTML =
    companies
      .map(([name, type, , percent, goal], i) => {
        if (
          filters.hidden
            ? i >= 3
            : (sector.value && sector.value !== type) ||
              !(name + " " + type)
                .toLowerCase()
                .includes(search.value.toLowerCase().trim())
        )
          return "";
        return `<article><button class="card" data-id="${i}"><div class="cover pic${i % 3}"><span>Series A</span></div><div class="info"><small>${type} · Demo</small><h3>${name}</h3><progress value="${percent}" max="100"></progress><div class="row"><b>${percent}% funded</b>$${goal}M target</div></div></button><button class="save" aria-label="Save ${name}" aria-pressed="${!!saved[i]}" data-save="${i}"><i data-lucide="bookmark"></i></button></article>`;
      })
      .join("") || "<p>No matches. Try another sector or name.</p>";
  icons();
}
cards();
search.oninput = sector.onchange = cards;
$("#all").onclick = () => {
  filters.hidden = !filters.hidden;
  $("#all").innerHTML =
    (filters.hidden ? "View all" : "Featured only") +
    ' <i data-lucide="arrow-right"></i>';
  $("section h2").textContent = filters.hidden
    ? "Featured startups"
    : "All startups";
  cards();
  if (!filters.hidden) search.focus();
};
function show(title, body) {
  modal.innerHTML = `<button aria-label="Close" data-close><i data-lucide="x"></i></button><h2 id="title">${title}</h2>${body}`;
  icons();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function detail(i) {
  const [name, type, desc, p, g] = companies[i];
  show(
    name,
    `<div class="cover pic${i % 3}"></div><p>${type} · Series A · Fictional listing</p><p>${desc}</p><b>${p}% of $${g}M target · ${money(10000 * g * p)} raised</b>
<form><label>Demo amount (USD)<input type="number" required min="100" max="${10000 * g * (100 - p)}" value="100"></label>
<p>Minimum $100. This simulation saves locally and moves no funds.</p><button class="primary">Add to demo portfolio</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    holdings[i] = (holdings[i] || 0) + $("form input").valueAsNumber;
    localStorage.sproutPortfolio = JSON.stringify(holdings);
    portfolio();
  };
}
function portfolio() {
  const rows = (obj, amount) =>
    companies
      .map(([name], i) =>
        obj[i]
          ? `<button class="entry" data-id="${i}">${name} <b>${amount ? money(Number(obj[i])) : "↗"}</b></button>`
          : "",
      )
      .join("");
  show(
    "Your portfolio",
    `<p>Demo total · Stored on this device</p><h2>${money(Object.values(holdings).reduce((a, b) => a + Number(b), 0))}</h2>${rows(holdings, true) || "<p>Add a simulated investment from a startup listing.</p>"}<h3>Saved startups</h3>${rows(saved, false) || "<p>Bookmark a company to find it here.</p>"}<a class="primary" href="#explore" data-close>Explore startups</a>${Object.keys(holdings).length ? '<button id="clear">Reset demo investments</button>' : ""}`,
  );
  if ($("#clear"))
    $("#clear").onclick = () => {
      if (confirm("Clear all simulated investments?")) {
        for (const i in holdings) delete holdings[i];
        localStorage.removeItem("sproutPortfolio");
        portfolio();
      }
    };
}
function guide() {
  show(
    "How it works",
    `<h3>01 · Discover</h3><p>Browse fictional companies that have completed Series A. Compare funding progress and save your favorites.</p><h3>02 · Simulate</h3><p>Choose a startup and enter at least $100 to model an investment. No wallet is required.</p><h3>03 · Track</h3><p>Open Portfolio to review simulated allocations saved in this browser. No shares are issued.</p><a href="#explore" data-close class="primary">Explore startups</a>`,
  );
}
function protocol() {
  show(
    "Protocol explorer",
    `<p>Select a layer of the proposed Solana architecture. These programs are conceptual.</p><div class="stack">${["Token-2022", "Transfer hook", "Settlement"].map((n, i) => `<button data-layer="${i}">${n}</button>`).join("")}</div><p id="layer" aria-live="polite"></p>`,
  );
  const layers = [
    "The proposed SPV share token would start with frozen accounts. A trustee could authorize eligible holders and handle redemptions.",
    "A transfer hook would check sender and receiver eligibility, lockups and holder limits before allowing transfers.",
    "The design separates global USDC settlement from a domestic INR ledger. Neither rail is active in this demo.",
  ];
  const select = (el) => {
    modal
      .querySelectorAll("[data-layer]")
      .forEach((b) => b.setAttribute("aria-pressed", b === el));
    $("#layer").textContent = layers[el.dataset.layer];
  };
  modal
    .querySelectorAll("[data-layer]")
    .forEach((b) => (b.onclick = () => select(b)));
  select($("[data-layer]"));
}
const phantom = window.phantom?.solana;
function updateWallet() {
  const key = phantom?.publicKey?.toString();
  $(".wallet span").textContent = key
    ? key.slice(0, 4) + "…" + key.slice(-4)
    : "Connect wallet";
}
phantom?.on("disconnect", updateWallet);
phantom?.on("accountChanged", updateWallet);
function wallet() {
  show(
    "Connect wallet",
    `<p>Connecting displays your public address. Only the Devnet lab requests test transactions.</p><button id="connect" class="primary">${phantom?.publicKey ? "Disconnect" : "Connect Phantom"}</button><p role="status"></p><button data-view="devnet" class="primary">Open Devnet lab</button><button data-view="portfolio">Continue with demo →</button>`,
  );
  const status = $("[role=status]");
  if (phantom?.publicKey) status.textContent = phantom.publicKey.toString();
  $("#connect").onclick = async (e) => {
    if (!phantom?.isPhantom) {
      status.innerHTML =
        'Phantom is unavailable in this browser. <a href="https://phantom.com/" target="_blank" rel="noopener">Get Phantom ↗</a>';
      return;
    }
    e.target.disabled = true;
    try {
      if (phantom.publicKey) await phantom.disconnect();
      else await phantom.connect();
      updateWallet();
      if (status.isConnected) wallet();
    } catch {
      status.textContent = "Wallet request canceled or unavailable.";
    } finally {
      e.target.disabled = false;
    }
  };
}
document.onclick = (e) => {
  const el = e.target.closest("button,a");
  if (!el) return;
  const { view, id, save, close } = el.dataset;
  $("#menu").setAttribute(
    "aria-expanded",
    $("nav").classList.toggle(
      "open",
      el.id === "menu" && !$("nav").classList.contains("open"),
    ),
  );
  if (view) ({ guide, protocol, portfolio, wallet, devnet })[view]();
  if (close !== undefined) modal.close();
  if (id !== undefined) detail(id);
  if (save !== undefined) {
    saved[save] = !saved[save];
    localStorage.sproutSaved = JSON.stringify(saved);
    el.setAttribute("aria-pressed", saved[save]);
  }
};
if (
  matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)")
    .matches
) {
  $(".sky").onpointermove = (e) => {
    $(".art").style.translate =
      (e.clientX / innerWidth - 0.5) * 16 +
      "px " +
      (e.clientY / innerHeight - 0.5) * 12 +
      "px";
  };
  $("#cards").onpointermove = (e) => {
    const card = e.target.closest("article");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.transform =
      "perspective(800px) rotateY(" +
      ((e.clientX - r.left) / r.width - 0.5) * 12 +
      "deg) rotateX(" +
      (0.5 - (e.clientY - r.top) / r.height) * 12 +
      "deg)";
    card.onpointerleave = () => (card.style.transform = "");
  };
}
import { Buffer } from "buffer";
window.Buffer ??= Buffer;
async function devnet() {
  show(
    "Devnet lab",
    '<p>Test assets only. Use a Devnet wallet. Transactions require approval in Phantom.</p><div id="lab">Loading…</div>',
  );
  const root = $("#lab");
  try {
    const { lab } = await import("./devnet.js");
    await lab(root, phantom);
  } catch {
    root.textContent = "Could not load Devnet. Please retry.";
  }
}
