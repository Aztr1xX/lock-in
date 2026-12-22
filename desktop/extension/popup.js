// What the add-on is doing right now, in one line, and the one switch it may still need.
const $ = (id) => document.getElementById(id);
$("private").addEventListener("click", () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }));

function show(s) {
  const time = new Date(s.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const [title, text] =
    !s.linked ? ["Not connected", "Open Study Shrub on this PC and set up blocking in Settings."]
    : s.mode === "strong" ? ["Resting", "Strong mode in Study Shrub filters YouTube by itself."]
    : !s.privateOk ? ["One more switch", "Turn on \"Allow in Incognito\" (\"Allow in InPrivate\" in Edge). Until then YouTube stays shut in rounds."]
    : s.on && s.why === "browser" ? ["YouTube is shut", `${s.browser} is open without this add-on. Close it, or add this there too.`]
    : s.on && s.why ? ["YouTube is shut", `It opens again in a moment, or when your round ends at ${time}.`]
    : s.on ? ["Round on", `YouTube is open for studying only, until ${time}.`]
    : ["Ready", "YouTube works as normal until your next round."];
  $("title").textContent = title;
  $("text").textContent = text;
  $("private").hidden = !(s.linked && !s.privateOk && s.mode !== "strong");
}
const port = chrome.runtime.connect({ name: "popup" });
port.onMessage.addListener((m) => { if (m.state) show(m.state); });
