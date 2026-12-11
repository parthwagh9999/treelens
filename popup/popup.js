const $ = (id) => document.getElementById(id);
const core = window.TreeLensCore;

let currentHost = "";
let activeTabId = null;
let toastTimer = null;

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1600);
}

async function copyOut(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    toast(label || "Copied!");
  } catch {
    toast("Formatted (clipboard blocked)");
  }
}

async function loadSettingsAndTab() {
  const { tlEnabled = true, tlDisabledHosts = [] } = await chrome.storage.local.get(["tlEnabled", "tlDisabledHosts"]);
  $("globalToggle").checked = tlEnabled;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id || null;

  if (!tab?.url || !/^https?:/i.test(tab.url)) {
    $("siteLabel").textContent = "Site: Internal / Non-HTTP tab";
    $("siteToggle").disabled = true;
    $("tabStatusPill").textContent = "Internal Chrome page";
    $("inspectTabBtn").disabled = true;
    return;
  }

  try {
    currentHost = new URL(tab.url).hostname;
  } catch {
    currentHost = "";
  }
  $("siteLabel").textContent = `Auto-view on ${currentHost || "this site"}`;
  $("siteToggle").checked = !tlDisabledHosts.includes(currentHost);

  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: "TL_INSPECT_TAB" });
    if (res?.status === "active") {
      $("tabStatusPill").textContent = "TreeLens active on tab";
      $("tabStatusPill").className = "pill accent truncate";
    } else if (res?.ok) {
      $("tabStatusPill").textContent = `Raw ${res.kind.toUpperCase()} detected`;
      $("tabStatusPill").className = "pill truncate";
    } else {
      $("tabStatusPill").textContent = "Normal webpage (not raw JSON/CSV)";
    }
  } catch {
    // Fallback check via scripting if content script wasn't injected yet
    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const pre = document.body?.querySelector(":scope > pre");
          if (!pre) return { ok: false };
          const raw = pre.textContent.trim();
          if (raw[0] === "{" || raw[0] === "[") {
            try { JSON.parse(raw); return { ok: true, kind: "json" }; } catch {}
          }
          return { ok: false };
        }
      });
      $("tabStatusPill").textContent = result?.ok ? `Raw ${result.kind.toUpperCase()} ready` : "Normal webpage";
    } catch {
      $("tabStatusPill").textContent = "Unavailable on this tab";
    }
  }
}

$("globalToggle").addEventListener("change", async () => {
  await chrome.storage.local.set({ tlEnabled: $("globalToggle").checked });
  toast($("globalToggle").checked ? "Auto-Viewer enabled" : "Auto-Viewer paused");
});

$("siteToggle").addEventListener("change", async () => {
  if (!currentHost) return;
  const { tlDisabledHosts = [] } = await chrome.storage.local.get("tlDisabledHosts");
  const next = $("siteToggle").checked
    ? tlDisabledHosts.filter((h) => h !== currentHost)
    : [...new Set([...tlDisabledHosts, currentHost])];
  await chrome.storage.local.set({ tlDisabledHosts: next });
  toast($("siteToggle").checked ? `Enabled on ${currentHost}` : `Disabled on ${currentHost}`);
});

$("inspectTabBtn").addEventListener("click", async () => {
  if (!activeTabId) return;
  try {
    let res = await chrome.tabs.sendMessage(activeTabId, { type: "TL_INSPECT_TAB" }).catch(() => null);
    if (!res) {
      await chrome.scripting.executeScript({
        target: { tabId: activeTabId },
        files: ["utils/treelens_core.js", "content/json_viewer.js"]
      });
      res = await chrome.tabs.sendMessage(activeTabId, { type: "TL_INSPECT_TAB" }).catch(() => null);
    }
    if (res?.raw) {
      $("inp").value = res.raw;
      $("out").textContent = res.raw.slice(0, 6000);
      await chrome.tabs.sendMessage(activeTabId, { type: "TL_FORCE_RENDER" }).catch(() => {});
      $("tabStatusPill").textContent = "TreeLens active on tab";
      $("tabStatusPill").className = "pill accent truncate";
      toast("Loaded active tab payload!");
    } else if (res?.status === "active") {
      toast("TreeLens viewer is already active on this tab");
    } else {
      toast("Active tab is not raw JSON or CSV");
    }
  } catch {
    toast("Cannot inspect this tab");
  }
});

$("clearEditorBtn").addEventListener("click", () => {
  $("inp").value = "";
  $("out").textContent = "Cleared. Paste JSON or click Inspect Tab.";
  toast("Editor cleared");
});

$("resetSettingsBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ tlEnabled: true, tlDisabledHosts: [] });
  $("globalToggle").checked = true;
  if (currentHost) $("siteToggle").checked = true;
  toast("Auto-Viewer settings reset");
});

$("fmtBtn").addEventListener("click", async () => {
  try {
    const pretty = JSON.stringify(JSON.parse($("inp").value), null, 2);
    $("out").textContent = pretty;
    await copyOut(pretty, "Formatted & copied!");
  } catch (e) {
    $("out").textContent = "Invalid JSON: " + e.message;
  }
});

$("minBtn").addEventListener("click", async () => {
  try {
    const min = JSON.stringify(JSON.parse($("inp").value));
    $("out").textContent = min;
    await copyOut(min, "Minified & copied!");
  } catch (e) {
    $("out").textContent = "Invalid JSON: " + e.message;
  }
});

$("tsBtn").addEventListener("click", async () => {
  try {
    const ts = core.inferTs(JSON.parse($("inp").value));
    $("out").textContent = ts;
    await copyOut(ts, "TypeScript copied!");
  } catch (e) {
    $("out").textContent = "Invalid JSON: " + e.message;
  }
});

$("csvBtn").addEventListener("click", async () => {
  try {
    const arr = JSON.parse($("inp").value);
    const csv = core.jsonArrayToCsv(arr);
    if (!csv) {
      $("out").textContent = "Provide a JSON array of objects to convert to CSV.";
      return;
    }
    $("out").textContent = csv;
    await copyOut(csv, "CSV copied!");
  } catch (e) {
    $("out").textContent = "Invalid JSON: " + e.message;
  }
});

loadSettingsAndTab();
