async function injectExistingTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["utils/treelens_core.js", "content/json_viewer.js"]
        });
      } catch {
        // Ignore protected tabs or tabs not ready
      }
    }
  } catch {
    // Ignore query errors
  }
}

chrome.runtime.onInstalled.addListener(() => {
  injectExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
  injectExistingTabs();
});
