"use strict";

// Enhance the static GitHub links without making downloads depend on the API.
(() => {
  const endpoint = "https://api.github.com/repos/KoLoRang/timing-bomb/releases/latest";
  const cacheKey = "timingbomb.latest-release.v1";
  const cacheLifetime = 15 * 60 * 1000;

  function validateInfo(info) {
    if (!info || typeof info.version !== "string" || !info.version.trim() || info.version.length > 80) return null;
    const version = info.version;
    const filename = `TimingBomb-${version.replace(/^v/, "")}-arm64.dmg`;
    let downloadUrl = null;
    try {
      const url = new URL(info.downloadUrl);
      const path = `/KoLoRang/timing-bomb/releases/download/${encodeURIComponent(version)}/${encodeURIComponent(filename)}`;
      if (url.origin === "https://github.com" && !url.username && !url.password && url.pathname === path && !url.search && !url.hash) downloadUrl = url.href;
    } catch { /* Missing assets keep the original release-page link. */ }
    return { version, downloadUrl };
  }

  function showRelease(info) {
    document.querySelectorAll("[data-release-version]").forEach(label => {
      label.textContent = info.version;
      label.hidden = false;
    });
    if (!info.downloadUrl) return;
    document.querySelectorAll("[data-mac-download]").forEach(link => {
      link.href = info.downloadUrl;
      link.title = `下载 TimingBomb ${info.version} · Apple Silicon · DMG`;
    });
  }

  async function loadLatestRelease() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey));
      const age = Date.now() - cached?.fetchedAt;
      const info = validateInfo(cached?.release);
      if (Number.isFinite(age) && age >= 0 && age < cacheLifetime && info?.downloadUrl) {
        showRelease(info);
        return;
      }
    } catch { /* Storage may be unavailable, including when opened via file://. */ }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit",
        signal: controller.signal
      });
      if (!response.ok) return;
      const release = await response.json();
      if (release.draft !== false || release.prerelease !== false || typeof release.tag_name !== "string") return;
      const filename = `TimingBomb-${release.tag_name.replace(/^v/, "")}-arm64.dmg`;
      const asset = Array.isArray(release.assets) ? release.assets.find(item => item?.name === filename && item.state === "uploaded") : null;
      const info = validateInfo({ version: release.tag_name, downloadUrl: asset?.browser_download_url });
      if (!info) return;
      showRelease(info);
      if (info.downloadUrl) {
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ fetchedAt: Date.now(), release: info })); } catch { /* Downloads also work without storage. */ }
      }
    } catch { /* Network errors and rate limits leave the static links usable. */ }
    finally { clearTimeout(timeout); }
  }

  void loadLatestRelease();
})();
