// The first page after adding the add-on: what it reads, a clear yes before it reads anything,
// then the two things it needs, and a way to see it work without a round.
const $ = (id) => document.getElementById(id);
let port, asked = false;

function show(s) {
  $("before").hidden = s.agreed;
  $("after").hidden = !s.agreed;
  if (s.agreed && asked) { asked = false; $("on").focus(); }
  $("app").textContent = s.linked ? "Connected." : "Not connected. Open Study Shrub on this PC and set up blocking in Settings. It's an app for Windows.";
  $("private").textContent = s.privateOk ? "Allowed." : "Turn on \"Allow in Incognito\" (\"Allow in InPrivate\" in Edge). Until then YouTube stays shut in rounds.";
  $("setting").hidden = s.privateOk;
  const time = new Date(s.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("trying").textContent = s.trying ? `On until ${time}. Search for a lesson, then for something fun.`
    : s.on ? `A round is on until ${time}, so it's working now.`
    : "This filters YouTube as a round would. It works without the app.";
  $("try").hidden = s.on;
}
function connect() {
  port = chrome.runtime.connect({ name: "welcome" });
  port.onMessage.addListener((m) => { if (m.state) show(m.state); });
  port.onDisconnect.addListener(() => setTimeout(connect, 500)); // the browser rests idle add-ons
}
$("agree").addEventListener("click", () => { asked = true; port.postMessage({ do: "agree" }); });
$("try").addEventListener("click", () => port.postMessage({ do: "try" }));
$("setting").addEventListener("click", () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }));
connect();
