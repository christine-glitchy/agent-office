// Dev-only: renders the whole app against made-up data so the UI can be reviewed outside Tauri.
// Open http://localhost:1420/preview.html while `npm run dev` is running.
import React from "react";
import ReactDOM from "react-dom/client";
import { mockIPC } from "@tauri-apps/api/mocks";
import { emit } from "@tauri-apps/api/event";
import "@fontsource-variable/archivo/wdth.css";
import "../styles.css";
import App from "../App";
import { setScreenBase } from "../api";
import type { Agent, CosRequest, GameMode, GameView, Room, Snapshot } from "../api";
import { AREAS, CITIES, STOPS } from "../game/achievements";
import { DECORATIONS, EXTRAS, SPOTS, available } from "../campus/decor";
import { EVENTS, inWindow, overrideSceneForPreview } from "../campus/season";
import { canvas, figureFrames, lookForAgent } from "./art";
import type { RawPack } from "../characters/manifest";
import { benchForPreview, zzzAfterForPreview } from "./world";

// Character collections. The app reads them from the app data folder through `character_packs`;
// here, the dev pack in src/characters/pack/ (if this Mac has one; this file is the preview's own
// entry, so it never reaches `dist/`) stands in as the legacy `crew` collection, plus a small
// collection drawn by the office itself, to show more than one. `?packs=none` shows the empty
// gallery; `?packs=dev` only the dev pack.
const devJson = import.meta.glob<unknown>("../characters/pack/characters.json", { eager: true, import: "default" });
const devSheet = import.meta.glob<string>("../characters/pack/sheet.png", { eager: true, query: "?url", import: "default" });

/** An original collection: the office's own drawn figures, cut into a sheet. */
function sampleCollection(): RawPack {
  const figs = Array.from({ length: 6 }, (_, i) => figureFrames(lookForAgent({ name: `sample-${i}`, role: "worker" }))["down-0"]);
  const w = Math.max(...figs.map((f) => f.width));
  const h = Math.max(...figs.map((f) => f.height));
  const [sheet, g] = canvas(w * figs.length, h);
  figs.forEach((f, i) => g.drawImage(f, i * w, h - f.height));
  return {
    folder: "office-originals",
    sheets: { "sheet.png": sheet.toDataURL() },
    manifest: {
      format: 2,
      id: "office-originals",
      name: "Office originals",
      provenance: "original",
      source: "Drawn by the office (preview sample)",
      autoAssign: false,
      height: h,
      sheet: "sheet.png",
      characters: figs.map((_, i) => ({
        id: `o${String(i + 1).padStart(2, "0")}`,
        name: `Original ${i + 1}`,
        body: [i * w, 0, w, h],
        portrait: [i * w, 0, w, Math.min(w, h)],
        retired: i === 5,
      })),
    },
  };
}

function characterPacks(): RawPack[] {
  const which = new URLSearchParams(location.search).get("packs") ?? "two";
  if (which === "none") return [];
  const out: RawPack[] = [];
  const json = Object.values(devJson)[0];
  const sheet = Object.values(devSheet)[0];
  if (json && sheet) out.push({ folder: "crew", manifest: json, sheets: { "sheet.png": sheet } });
  if (which !== "dev") out.push(sampleCollection());
  return out;
}

// Screens come from the kit's examples here, not the office's screen:// scheme.
setScreenBase("/_office/");

const rooms: Room[] = ["api", "web-app", "data-tools", "docs", "prototypes", "infra", "mobile", "billing"].map((name, i) => ({
  id: `room-${i}`,
  name,
  original: name,
  path: `/tmp/${name}`,
  kind: "repo",
  color: null,
  areas: name === "api" ? [{ id: "w-main", name: "Building" }, { id: "w-gtm", name: "GTM/Ops" }, { id: "w-prod", name: "Product" }] : [],
}));

const helper = (id: string, task: string, kind: string, running = true) => ({ id, task, kind, running, startedAt: Date.now() - 9 * 60_000, updatedAt: Date.now() - (running ? 5_000 : 4 * 60_000) });

const agent = (id: string, name: string, roomId: string, state: Agent["state"], headline = "", unread = false, extra: Partial<Agent> = {}): Agent => ({
  id,
  name,
  roomId,
  role: "worker",
  managed: true,
  title: headline || "Refactor the sync job",
  task: "Refactor the sync job",
  state,
  brief: headline ? { status: state === "needs_you" ? "needs_input" : "done", headline, points: [], questions: [], links: [] } : null,
  activity: state === "working" ? "Edit: src/sync.ts" : null,
  prompt: null,
  updatedAt: Date.now() - 4 * 60_000,
  unread,
  area: roomId === "room-0" ? (name === "Wren" ? "GTM/Ops" : "Building") : null,
  // Otto runs one of the agency staff (they leave their spot for his desk) and a general helper.
  helpers: name === "Otto" ? [helper("h1", "Build the retry settings screen", "frontend-developer"), helper("h2", "Check the failing tests", "general-purpose")] : [],
  ask: null,
  desk: null,
  blocked: false,
  screens: [],
  work: { Otto: 140, Wren: 40, Iris: 75, Mabel: 12, Bea: 30, Cleo: 95 }[name] ?? 0,
  ...extra,
});

const agents: Agent[] = [
  agent("a1", "Otto", "room-0", "working"),
  agent("a2", "Wren", "room-0", "needs_you", "The retry job can run hourly or daily. Which do you want?", true, {
    brief: {
      status: "needs_input",
      headline: "The retry job can run hourly or daily. Which do you want?",
      points: ["Hourly costs about 2,400 extra API calls a day", "Daily means failed syncs wait up to 24 hours"],
      questions: [{ q: "How often should the retry job run?", options: ["Hourly", "Daily", "Every 6 hours"] }],
      links: [{ label: "PR #212 in api", url: "https://github.com/acme/api/pull/212" }],
    },
    screens: [{ path: "examples/decision", title: "How often should failed syncs retry?", updatedAt: Date.now() - 4 * 60_000, agent: "Wren", room: "api" }],
  }),
  agent("a3", "Iris", "room-1", "done", "Opened PR #318, which fixes the signup button on small phones.", true, {
    screens: [{ path: "examples/before-after", title: "Sign-up button on a 320px phone", updatedAt: Date.now() - 2 * 3_600_000, agent: "Iris", room: "web-app" }],
  }),
  agent("a4", "Hugo", "room-1", "idle"),
  agent("a5", "Mabel", "room-2", "working", "", false, {
    screens: [{ path: "examples/dashboard", title: "Split the sync queue by workspace", updatedAt: Date.now() - 20_000, agent: "Mabel", room: "data-tools" }],
  }),
  agent("a6", "Ada", "room-3", "waiting", "Waiting for your OK to use Bash", false, {
    screens: [{ path: "examples/release-notes", title: "Release notes, week of 23 Nov", updatedAt: Date.now() - 6 * 60_000, agent: "Ada", room: "docs" }],
  }),
  agent("a7", "Bea", "room-4", "working"),
  agent("a8", "Cleo", "room-4", "needs_you", "2 questions for you", true, {
    screens: [{ path: "examples/questions", title: "Three bugs shaped for the next sprint", updatedAt: Date.now() - 3 * 60_000, agent: "Cleo", room: "prototypes" }],
    helpers: [helper("h4", "Benchmark trade-business pricing", "general-purpose")],
    ask: [
      {
        question: "How should the base price work for a 1–5 person business?",
        header: "Pricing",
        multiSelect: false,
        options: [
          { label: "Flat price per business", description: "One price whatever the headcount." },
          { label: "Base plus per extra user", description: "The owner is included; each extra cardholder adds a little." },
          { label: "Not decided yet", description: "Model a couple of options and recommend one." },
        ],
      },
      {
        question: "What can count toward the revenue target?",
        header: "Revenue",
        multiSelect: true,
        options: [
          { label: "Subscriptions", description: "" },
          { label: "Interchange", description: "Card spend revenue." },
        ],
      },
    ],
  }),
  agent("a9", "Dex", "room-5", "idle"),
];
// `?crowd` fills one room, to check how rooms size themselves.
if (new URLSearchParams(location.search).has("crowd"))
  ["Nell", "Pip", "Rhys", "Sol", "Tess", "Uma", "Vic", "Wes"].forEach((n, i) =>
    agents.push(agent(`c${i}`, n, "room-0", i % 3 ? "working" : "idle", "", false, { work: i * 22 })),
  );

const requests: CosRequest[] = [
  {
    id: "r3",
    text: "Tidy up the onboarding emails copy",
    createdAt: Date.now(),
    sentAt: Date.now(),
    state: "asking",
    question: "Should this go to web-app or docs?",
    options: [
      { label: "web-app", room: "web-app" },
      { label: "docs", room: "docs" },
    ],
    result: null,
    agentId: null,
    files: ["/Users/you/Library/Application Support/agent-office/attachments/3f2a9c1d0b/2027 planning.md"],
  },
  {
    id: "r4",
    text: "Draft the Q1 roadmap one-pager from last week's planning notes",
    createdAt: Date.now(),
    sentAt: Date.now(),
    state: "sent",
    question: null,
    options: [],
    result: null,
    agentId: null,
    files: [],
  },
  {
    id: "r2",
    text: "Fix the flaky billing webhook test",
    createdAt: Date.now() - 600_000,
    sentAt: Date.now() - 600_000,
    state: "routed",
    question: null,
    options: [],
    result: "Sent to Otto in api",
    agentId: "a1",
    files: [],
  },
];

const params = new URLSearchParams(location.search);
const nowLimits = {
  session: { used: 47, resetsAt: Date.now() + 37 * 60_000 },
  week: { used: 36, resetsAt: Date.now() + 2 * 86_400_000 },
  fable: { used: 0, resetsAt: Date.now() + 2 * 86_400_000 },
  updatedAt: Date.now() - 90_000,
  error: null,
};

// The agency game: a few Firsts and part of a tour already earned. `?game=quiet|off` picks the mode,
// `&fresh` starts with nothing earned.
const day = 86_400_000;
const game: GameView =
  params.get("fresh") !== null
    ? { mode: "on", milestones: {}, tour: {}, visited: [], welcomed: false, unlocked: {}, openAll: false }
    : {
        mode: "on",
        milestones: { debut: Date.now() - 3 * day, "fan-letter": Date.now() - 3 * day, "new-studio": Date.now() - 9 * day, makeover: Date.now() - day, "tour-rehearsal": Date.now() - 2 * day, "tour-finale": Date.now() - day },
        tour: { dream: ["rehearsal", "finale"], "pink-venom": ["finale"] },
        visited: ["lobby", "cafe", "dreamscape"],
        welcomed: true,
        unlocked: {},
        openAll: false,
      };
if (["on", "quiet", "off"].includes(params.get("game") ?? "")) game.mode = params.get("game") as GameMode;
// Decorations (D42). By default a few spots are decorated: an item, and a standee, a poster and a
// plush of the preview's own drawn collection. `&decor` opens everything and puts every original
// item in a spot; `&nodecor` leaves every spot as it was; `&earned` has the gold record earned.
const decor: Record<string, string> =
  params.get("nodecor") !== null
    ? {}
    : params.get("decor") !== null
      ? Object.fromEntries(
          DECORATIONS.map((d, i) => [
            ["lobby-reception-left", "lobby-reception-right", "exec-plant", "lobby-waiting", "lobby-fame", "cafe-fan-lightstick", "cafe-fan-plush", "deck-flower-left", "deck-flower-right", "cafe-fan-left"][i],
            `item:${d.id}`,
          ]),
        )
      : {
          "lobby-reception-left": "item:balloon-bunch",
          "cafe-fan-right": "standee:office-originals:o02",
          "cafe-fan-plush": "plush:office-originals:o03",
          "lobby-fame": "poster:office-originals:o01",
          "deck-flower-left": "item:star-lantern",
        };
if (params.get("decor") !== null) game.openAll = true;
if (params.get("earned") !== null) game.unlocked = { "gold-record": Date.now() - day };
// With &fresh, the backend's first-launch welcome runs a moment after the app opens: it silently
// awards what's already true (rooms exist, so New studio), then marks the game welcomed.
if (!game.welcomed)
  setTimeout(() => {
    snap.game = { ...snap.game, milestones: { ...snap.game.milestones, "new-studio": Date.now() }, welcomed: true };
    emit("snapshot", { ...snap });
  }, 1500);

// Seasons and weather (D42). The snapshot has the app's defaults unless `&density=gentle|full|off`,
// `&seasonal=off` or `&hemisphere=north|south` say otherwise. `&season=spring|summer|autumn|winter`,
// `&event=<event id>|none` and `&weather=<kind>` force what the date would pick, so every look can be
// screenshotted on any day. (A forced event's items arrive as the app would, the first time.)
const scenery: Snapshot["scenery"] = {
  seasonal: params.get("seasonal") !== "off",
  weather: (["off", "gentle", "full"].includes(params.get("density") ?? "") ? params.get("density") : "gentle") as Snapshot["scenery"]["weather"],
  hemisphere: (["north", "south"].includes(params.get("hemisphere") ?? "") ? params.get("hemisphere") : "auto") as Snapshot["scenery"]["hemisphere"],
};
{
  const season = params.get("season");
  const event = params.get("event");
  const weather = params.get("weather");
  overrideSceneForPreview({
    ...(["spring", "summer", "autumn", "winter"].includes(season ?? "") ? { season: season as "spring" } : {}),
    ...(event === "none" ? { event: null } : event && EVENTS.some((e) => e.id === event) ? { event: event as (typeof EVENTS)[number]["id"] } : {}),
    ...(weather && ["clear", "cloudy", "rain", "petals", "leaves", "snow", "sun"].includes(weather) ? { weather } : {}),
  });
}

/** Mirrors the backend's game_event, so the preview earns things as the app would. */
function gameEvent(kind: string, detail: string): GameView {
  const g = snap.game;
  if (g.mode === "off") return g;
  const earn = (id: string) => {
    if (g.milestones[id] != null) return;
    g.milestones = { ...g.milestones, [id]: Date.now() };
    // As the backend's grant_unlocks: what this achievement unlocks, in the same snapshot.
    for (const e of EXTRAS) if (e.unlock === `achievement:${id}` && g.unlocked[e.id] == null) g.unlocked = { ...g.unlocked, [e.id]: Date.now() };
  };
  if (kind === "visit") {
    if (!(AREAS as readonly string[]).includes(detail)) throw `Unknown area: ${detail}`;
    if (!g.visited.includes(detail)) g.visited = [...g.visited, detail];
    if (AREAS.every((a) => g.visited.includes(a))) earn("open-house");
  } else if (kind === "perform") {
    if (!(STOPS as readonly string[]).includes(detail)) throw `Unknown stop: ${detail}`;
    const city = snap.theme || "dream";
    if (!CITIES.some((c) => c.id === city)) throw "There's no tour in this theme.";
    const done = g.tour[city] ?? [];
    if (!done.includes(detail)) g.tour = { ...g.tour, [city]: [...done, detail] };
    earn(`tour-${detail}`);
    if (STOPS.every((st) => g.tour[city]?.includes(st))) earn("sold-out");
    if (CITIES.every((c) => STOPS.every((st) => g.tour[c.id]?.includes(st)))) earn("world-tour");
  } else if (kind === "lineup") {
    if (detail !== "") throw "lineup takes no detail";
    earn("full-line-up");
  } else throw `Unknown game event: ${kind}`;
  snap.game = { ...g };
  emit("snapshot", { ...snap });
  return snap.game;
}

const snap: Snapshot = {
  connected: params.get("offline") === null,
  error: null,
  rooms,
  hiddenRooms: [{ id: "room-x", name: "e2e", original: "e2e", path: "/tmp/e2e", kind: "repo", color: null, areas: [] }],
  agents: params.get("empty") !== null ? [] : agents,
  requests: params.get("empty") !== null ? [] : requests,
  cosName: params.get("cos") ?? "Raggy",
  askCosName: params.get("first") !== null,
  notifications: true,
  dreamHouse: true,
  theme: params.get("theme") ?? "dream",
  roomStyles: {},
  looks: {},
  wardrobe: { names: {}, decor },
  briefing: {
    summary: "Three things need you; everyone else is moving.",
    at: Date.now() - 120_000,
    items: [
      { kind: "decide", text: "Wren needs to know whether the retry job runs hourly or daily before finishing.", agents: ["Wren"], action: { type: "open", agent: "Wren", text: "", server: "" } },
      { kind: "unblock", text: "atlassian needs signing in for Otto and Hugo; one sign-in unblocks both.", agents: ["Otto", "Hugo"], action: { type: "mcp", agent: "", text: "", server: "atlassian" } },
      {
        kind: "connect",
        text: "Iris's PR #318 changes the signup flow Bea is testing.",
        agents: ["Iris", "Bea"],
        action: { type: "tell", agent: "Bea", text: "Heads-up: Iris just opened PR #318, which changes the signup button on small phones. Check your tests against it.", server: "" },
      },
    ],
  },
  briefingBusy: false,
  // A screen left by an agent no longer in the office; a kit example stands in for it.
  game,
  scenery,
  earlierScreens: params.get("empty") !== null ? [] : [{ path: "examples/dashboard", title: "Dark mode tokens", updatedAt: Date.now() - 26 * 3_600_000, agent: "Hugo", room: "web-app" }],
  saved: [
    { id: "0b86e6b1-4542-4adc-a368-bcbfed609610", name: "Ring article edit", roomId: "room-0", savedAt: Date.now() - 3 * 3_600_000, open: false },
  ],
  mcp: [
    { name: "atlassian", label: "atlassian", scope: "folder", status: "needs_sign_in", detail: null, waiting: ["Otto", "Hugo"], room: "room-0" },
    { name: "team-tools", label: "team-tools", scope: "you", status: "error", detail: "Cloudflare blocked the last request", waiting: [], room: null },
    { name: "linear-server", label: "linear-server", scope: "you", status: "connected", detail: null, waiting: [], room: null },
    { name: "claude.ai Notion", label: "Notion", scope: "claude.ai", status: "connected", detail: null, waiting: [], room: null },
    { name: "claude.ai Figma", label: "Figma", scope: "claude.ai", status: "idle", detail: null, waiting: [], room: null },
    { name: "claude.ai Vercel", label: "Vercel", scope: "claude.ai", status: "idle", detail: null, waiting: [], room: null },
  ],
  usage: params.get("nousage") !== null ? null : {
    limits: nowLimits,
    accounts: [
      { id: "acc-1", name: params.get("longacct") !== null ? "Acme Creative Studio (work)" : "Acme", email: "sam@acme.example", active: true, limits: nowLimits },
      {
        id: "acc-2",
        name: "Personal",
        email: "sam@acme.example",
        active: false,
        limits: {
          session: { used: 8, resetsAt: Date.now() + 3 * 3_600_000 },
          week: { used: 81, resetsAt: Date.now() + 4 * 86_400_000 },
          fable: null,
          updatedAt: Date.now() - 300_000,
          error: null,
        },
      },
    ],
  },
  setup: {
    // ?cmuxsetup: cmux chosen but not set up, so the top bar shows "Finish cmux setup".
    host: params.get("builtin") !== null ? "builtin" : params.get("cmuxsetup") !== null ? "cmux" : "orca",
    preference: "auto",
    orca: true,
    cmux: true,
    hooks: false,
    usageEverywhere: false,
    cmuxAccess: "cmux closed the connection. Its socket only lets in cmux's own terminals until you allow other apps.",
    cmuxPassword: false,
    claude: true,
    claudePath: "",
    elsewhere: params.get("elsewhere") !== null ? ["Jude", "Bea"] : [],
  },
};

// A made-up Claude screen for the terminal panel (?builtin, then open someone's terminal).
const screen = [
  "\x1b[1m ▐▛███▜▌\x1b[0m   Claude Code",
  "▝▜█████▛▘  Opus · Claude Max",
  "  ▘▘ ▝▝    ~/code/api",
  "",
  "\x1b[38;5;245m❯\x1b[0m Make the retry job configurable",
  "",
  "\x1b[38;5;114m⏺\x1b[0m I made the schedule a setting. Which default do you want, hourly or daily?",
  "",
  "\x1b[38;5;240m" + "─".repeat(100) + "\x1b[0m",
  "❯ ",
  "\x1b[38;5;240m" + "─".repeat(100) + "\x1b[0m",
  "  \x1b[38;5;245m⏵⏵ auto mode on\x1b[0m",
].join("\r\n");
const toB64 = (t: string) => btoa(String.fromCharCode(...new TextEncoder().encode(t)));

// `&life` shows the batch 2 emotes without waiting on real agents, with the zzz after 6 s of rest
// instead of 10 minutes. Hugo works (note), finishes (sparkle and ✓), has his result read, rests
// until his zzz, then is sent more work (the done → working note, D40), round and round. Dex rests
// idle until his zzz, then works for 3 s every 20 s, so a new idle stretch and zzz come round. (The
// heart is the app's own: play a show at a tour stop and let it run its 5 s.) Never in the app or
// the plain preview.
if (params.has("life")) {
  zzzAfterForPreview(6000);
  const set = (id: string, state: Agent["state"], unread = false) => {
    snap.agents = snap.agents.map((a) =>
      a.id === id ? { ...a, state, unread, activity: state === "working" ? "Edit: src/sync.ts" : null, updatedAt: Date.now() } : a,
    );
    emit("snapshot", { ...snap });
  };
  const hugo: [Agent["state"], boolean, number][] = [
    ["working", false, 3000],
    ["done", true, 3000],
    ["done", false, 8000],
  ];
  let step = 0;
  const next = () => {
    const [state, unread, ms] = hugo[step++ % hugo.length];
    set("a4", state, unread);
    setTimeout(next, ms);
  };
  setTimeout(next, 3000);
  setInterval(() => {
    set("a9", "working");
    setTimeout(() => set("a9", "idle"), 3000);
  }, 20000);
}

mockIPC(
  (cmd, args) => {
  if (cmd === "snapshot") return snap;
  if (cmd === "open_terminal" && snap.setup.host === "builtin") {
    emit("open-terminal", (args as { agentId: string }).agentId);
    return null;
  }
  if (cmd === "terminal_attach") return [1, toB64(screen)];
  if (cmd === "set_usage_everywhere") {
    snap.setup = { ...snap.setup, usageEverywhere: (args as { on: boolean }).on };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_look") {
    const { who, character } = args as { who: string; character: string };
    const next = { ...snap.looks };
    if (character) next[who] = character;
    else delete next[who];
    snap.looks = next;
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "character_packs") return characterPacks();
  if (cmd === "set_character_name") {
    const { id, name } = args as { id: string; name: string | null };
    const names = { ...snap.wardrobe.names };
    const n = Array.from((name ?? "").trim()).slice(0, 40).join("");
    if (n) names[id] = n;
    else delete names[id];
    snap.wardrobe = { ...snap.wardrobe, names };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "assign_looks") {
    const { looks } = args as { looks: Record<string, string> };
    snap.looks = { ...looks, ...snap.looks };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_room_style") {
    const { roomId, style } = args as { roomId: string; style: string };
    const next = { ...snap.roomStyles };
    if (style) next[roomId] = style;
    else delete next[roomId];
    snap.roomStyles = next;
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_game_mode") {
    const { mode } = args as { mode: string };
    if (!["on", "quiet", "off"].includes(mode)) throw `Unknown game mode: ${mode}`;
    snap.game = { ...snap.game, mode: mode as GameMode };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_decor") {
    // As the backend: a spot id's format only; an item must be available and moves from any other spot.
    const { slot, value } = args as { slot: string; value: string | null };
    if (!/^[a-z0-9-]{1,32}$/.test(slot)) throw `That isn't a decoration spot: ${slot}`;
    const next = { ...snap.wardrobe.decor };
    if (!value) delete next[slot];
    else {
      if (!/^(item|standee|poster|plush|person):./.test(value)) throw `Can't put ${value} in a spot.`;
      if (value.startsWith("item:")) {
        const item = DECORATIONS.find((d) => `item:${d.id}` === value);
        if (!item) throw "There's no such decoration.";
        if (!available(item, snap.game)) throw `The ${item.name.toLowerCase()} isn't earned yet.`;
        for (const k of Object.keys(next)) if (next[k] === value) delete next[k];
      }
      if (!(slot in next) && Object.keys(next).length >= 32) throw "Too many decorated spots.";
      next[slot] = value;
    }
    snap.wardrobe = { ...snap.wardrobe, decor: next };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_scenery") {
    // As the backend: values off the fixed lists are refused.
    const { seasonal, weather, hemisphere } = args as unknown as Snapshot["scenery"];
    if (typeof seasonal !== "boolean" || !["off", "gentle", "full"].includes(weather) || !["auto", "north", "south"].includes(hemisphere))
      throw "That isn't a seasons and weather setting.";
    snap.scenery = { seasonal, weather, hemisphere };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "season_arrived") {
    // As the backend, but any date is let in when the preview forces an event (&event=), so the
    // arrival can be seen on any day. Silent: the items join `unlocked`, nothing toasts.
    const { event, date } = args as { event: string; date: string };
    const ev = EVENTS.find((e) => e.id === event);
    if (!ev) throw `There's no such event: ${event}`;
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw `That isn't a date: ${date}`;
    if (!params.get("event") && !inWindow(date.slice(5), ev.from, ev.to)) throw `${ev.name} isn't on ${date}.`;
    const items = EXTRAS.filter((e) => e.unlock === `season:${event}` && snap.game.unlocked?.[e.id] == null);
    if (!items.length) return false;
    snap.game = { ...snap.game, unlocked: { ...snap.game.unlocked, ...Object.fromEntries(items.map((e) => [e.id, Date.now()])) } };
    emit("snapshot", { ...snap });
    return true;
  }
  if (cmd === "open_all_extras") {
    snap.game = { ...snap.game, openAll: true };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "game_event") {
    const { kind, detail } = args as { kind: string; detail: string };
    return gameEvent(kind, detail);
  }
  if (cmd === "set_theme") {
    const prev = snap.theme;
    snap.theme = (args as { theme: string }).theme;
    if (snap.game.mode !== "off" && snap.theme !== prev && snap.game.milestones["concept-change"] == null)
      snap.game = { ...snap.game, milestones: { ...snap.game.milestones, "concept-change": Date.now() } };
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "set_dream_house") {
    snap.dreamHouse = (args as { on: boolean }).on;
    emit("snapshot", { ...snap });
    return null;
  }
  if (cmd === "rename_cos") {
    snap.cosName = (args as { name: string }).name;
    emit("snapshot", { ...snap });
    return snap.cosName;
  }
  if (cmd === "links")
    return {
      top: [
        { kind: "PR", label: "The retry schedule PR", url: "https://github.com/acme/api/pull/212" },
        { kind: "Notion", label: "Retry job PRD", url: "https://www.notion.so/acme/Retry-job-PRD-0123456789abcdef0123456789abcdef" },
      ],
      more: [{ kind: "Linear", label: "ENG-401 Configurable retries", url: "https://linear.app/acme/issue/ENG-401/configurable-retries" }],
    };
  if (cmd === "skills")
    return [
      { name: "draft-prd", description: "Draft a PRD from notes, tickets and calls", source: "project" },
      { name: "release", description: "Cut a release and post the notes to #product-updates", source: "project" },
      { name: "review-pr", description: "Review the open pull request for bugs and style", source: "you" },
      { name: "frontend-design:frontend-design", description: "Design distinctive, production-grade interfaces", source: "plugin" },
      { name: "vercel:deploy", description: "Deploy the current project to Vercel", source: "plugin" },
      { name: "clear", description: "Start fresh: clear the conversation", source: "built-in" },
      { name: "compact", description: "Shrink the conversation to free up room", source: "built-in" },
      { name: "mcp", description: "Manage MCP server connections", source: "built-in" },
    ];
  if (cmd === "helpers")
    return [
      helper("h1", "Search the billing code", "Explore"),
      helper("h2", "Check the failing tests", "general-purpose"),
      helper("h3", "Draft the migration for the jobs table", "general-purpose", false),
    ];
  if (cmd === "helper_work")
    return [
      { kind: "prompt", text: "Find every place the billing code retries a failed charge, and list them with file and line.", ts: "" },
      { kind: "tool", name: "Search", detail: "retry in src/billing", ts: "" },
      { kind: "tool", name: "Read", detail: "src/billing/charge.ts", ts: "" },
      { kind: "said", text: "Three places retry: `charge.ts:88`, `invoice.ts:140` and the nightly sweep in `jobs/retry.ts:12`.", ts: "" },
    ];
  if (cmd === "stop_agent") return "unqueued";
  if (cmd === "work" && new URLSearchParams(location.search).has("queued"))
    return [
      { kind: "prompt", text: "Make the retry job configurable", ts: "" },
      { kind: "tool", name: "Edit", detail: "src/jobs/retry.ts", ts: "" },
      { kind: "prompt", text: "Actually, keep the default at hourly", ts: "", queued: true },
    ];
  if (cmd === "work")
    return [
      { kind: "prompt", text: "Make the retry job configurable", ts: "" },
      { kind: "tool", name: "Read", detail: "src/jobs/retry.ts", ts: "" },
      { kind: "tool", name: "Edit", detail: "src/jobs/retry.ts", ts: "" },
      { kind: "said", text: "I made the schedule a setting. It needs a default, so I've asked which one you want before I open the PR. Everything else is ready: tests pass, and the migration only touches the jobs table.", ts: "" },
    ];
  return null;
  },
  { shouldMockEvents: true },
);

ReactDOM.createRoot(document.getElementById("host")!).render(React.createElement(App));

// `&places=<spot id>` opens Characters → Places at that spot once the office is up (`&places=char`:
// the first spot's "A character…" step), so the picker can be reviewed without a keyboard.
const placesAt = params.get("places");
if (placesAt)
  setTimeout(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "c" }));
    setTimeout(() => {
      const rows = [...document.querySelectorAll<HTMLButtonElement>(".chars-place")];
      const i = Math.max(0, SPOTS.findIndex((sp) => sp.id === placesAt));
      rows[i]?.click();
      if (placesAt === "char") setTimeout(() => [...document.querySelectorAll<HTMLButtonElement>(".decor-card")].find((b) => b.textContent?.includes("A character"))?.click(), 200);
    }, 300);
  }, 1500);

// `&zoom=<steps>`: once the campus is up, zoom in that many steps (as pressing + does), for close-up
// screenshots; with `&bench`, the timing then runs zoomed in.
const zoomSteps = Math.max(0, Math.min(8, Math.floor(Number(params.get("zoom")) || 0)));
if (zoomSteps)
  setTimeout(() => {
    for (let i = 0; i < zoomSteps; i++) document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
  }, 1500);

// `&bench`: once the campus is up, times idle frames with no weather and with each kind falling
// (Full, or `&density=gentle`), and shows the result in a box at the top left (and the console), so
// the cost of weather can be measured. `&bench=<frames>`, 200 by default.
if (params.has("bench"))
  setTimeout(() => {
    const n = Math.max(20, Number(params.get("bench")) || 200);
    const density = scenery.weather === "gentle" ? "gentle" : "full";
    const r = benchForPreview([null, "snow", "rain", "petals", "leaves", "sun", "cloudy", null], density, n);
    const text = r ? `draw() ms/frame over ${n} (${density}): ` + Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(", ") : "No world to time.";
    console.log(text);
    const pre = document.createElement("pre");
    pre.id = "bench";
    pre.textContent = text;
    pre.style.cssText = "position:fixed;left:8px;top:48px;z-index:99;background:#fff;color:#000;padding:6px;font:12px monospace;white-space:pre-wrap;max-width:60vw";
    document.body.appendChild(pre);
  }, 2500);
