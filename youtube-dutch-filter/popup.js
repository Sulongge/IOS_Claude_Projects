document.addEventListener("DOMContentLoaded", () => {
  const enableToggle = document.getElementById("enableToggle");
  const strictToggle = document.getElementById("strictToggle");
  const hiddenCountEl = document.getElementById("hiddenCount");
  const totalCountEl = document.getElementById("totalCount");

  chrome.storage.sync.get(
    ["ytdf_enabled", "ytdf_strict", "ytdf_hidden", "ytdf_total"],
    (result) => {
      enableToggle.checked = result.ytdf_enabled !== false;
      strictToggle.checked = result.ytdf_strict === true;
      hiddenCountEl.textContent = result.ytdf_hidden || 0;
      totalCountEl.textContent = result.ytdf_total || 0;
    }
  );

  enableToggle.addEventListener("change", () => {
    chrome.storage.sync.set({ ytdf_enabled: enableToggle.checked });
  });

  strictToggle.addEventListener("change", () => {
    chrome.storage.sync.set({ ytdf_strict: strictToggle.checked });
  });

  setInterval(() => {
    chrome.storage.sync.get(["ytdf_hidden", "ytdf_total"], (result) => {
      hiddenCountEl.textContent = result.ytdf_hidden || 0;
      totalCountEl.textContent = result.ytdf_total || 0;
    });
  }, 2000);
});
