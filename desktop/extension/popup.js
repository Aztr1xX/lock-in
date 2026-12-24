// What the add-on is doing right now, in one line, and the one thing it may still need.
const $ = (id) => document.getElementById(id);
const PRIVATE = ["Open the setting", `chrome://extensions/?id=${chrome.runtime.id}`];
const WELCOME = chrome.runtime.getURL("welcome.html");
let goes = "";
$("go").addEventListener("click", () => chrome.tabs.create({ url: goes }));

function show(s) {
  const time = new Date(s.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const [title, text, button] =
    !s.agreed ? ["Not on yet", "See what it reads on YouTube, then turn it on.", ["Take a look", WELCOME]]
    : s.trying ? ["Trying it out", `YouTube is open for studying only, until ${time}.`]
    : !s.linked ? ["Not connected", "Open Study Shrub on this PC and set up blocking in Settings.", ["How it works", WELCOME]]
    : s.mode === "strong" ? ["Resting", "Strong mode in Study Shrub filters YouTube by itself."]
    : !s.privateOk ? ["One more switch", "Turn on \"Allow in Incognito\" (\"Allow in InPrivate\" in Edge). Until then YouTube stays shut in rounds.", PRIVATE]
    : s.on && s.why === "browser" ? ["YouTube is shut", `${s.browser} is open without this add-on. Close it, or add this there too.`]
    : s.on && s.why ? ["YouTube is shut", `It opens again in a moment, or when your round ends at ${time}.`]
    : s.on ? ["Round on", `YouTube is open for studying only, until ${time}.`]
    : ["Ready", "YouTube works as normal until your next round."];
  $("title").textContent = title;
  $("text").textContent = text;
  $("go").hidden = !button;
  if (button) [$("go").textContent, goes] = button;
}
const port = chrome.runtime.connect({ name: "popup" });
port.onMessage.addListener((m) => { if (m.state) show(m.state); });
