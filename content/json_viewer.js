// TreeLens — Fast-Exit Raw JSON & CSV Interactive Viewer + TypeScript Inferencer
(() => {
  if (window.__tlContentMounted) return;
  window.__tlContentMounted = true;

  const core = window.TreeLensCore;
  if (!core) return;

  function findRawPre() {
    if (!document.body) return null;
    const pre = document.body.querySelector(":scope > pre");
    if (!pre) return null;
    // Ignore Chrome's built-in JSON pretty-printer toolbar / wrapper elements
    const otherKids = [...document.body.children].filter((c) => {
      if (c === pre) return false;
      if (c.classList.contains("json-formatter-container")) return false;
      if (c.id === "json-formatter-container") return false;
      if (c.tagName === "DIV" && c.querySelector('input[type="checkbox"]') && c.textContent.toLowerCase().includes("pretty")) return false;
      return true;
    });
    if (otherKids.length > 0) return null;
    return pre;
  }

  function detectPayload() {
    const pre = findRawPre();
    if (!pre) return null;
    const raw = (pre.textContent || "").trim();
    if (!raw) return null;

    if (raw[0] === "{" || raw[0] === "[") {
      try {
        const json = JSON.parse(raw);
        return { kind: "json", raw, data: json };
      } catch {
        // Not valid JSON; maybe CSV starting with bracket? Continue check.
      }
    }

    const ct = (document.contentType || "").toLowerCase();
    const isCsvUrl = /\.(csv|tsv)(\?|#|$)/i.test(location.href);
    const isCsvMime = ct === "text/csv" || ct === "application/csv" || ct === "text/tab-separated-values";
    const isPlainText = ct === "text/plain";

    if (isCsvUrl || isCsvMime || isPlainText) {
      const csvData = core.parseCsv(raw);
      if (csvData) {
        return { kind: "csv", raw, csvData };
      }
    }
    return null;
  }

  let activeToastTimer = null;
  function showPageToast(msg) {
    let el = document.getElementById("tl-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "tl-toast";
      el.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:2147483647;background:#21262D;color:#E6EDF3;border:1px solid #30363D;padding:8px 14px;border-radius:9999px;font:600 12px/1 -apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);transition:opacity 0.2s;";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(activeToastTimer);
    activeToastTimer = setTimeout(() => { el.style.opacity = "0"; }, 1700);
  }

  function renderCsvViewer(raw, csvData) {
    document.body.textContent = "";
    document.body.style.cssText = "margin:0;background:#0D1117;color:#E6EDF3;font:13px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;";

    const bar = document.createElement("div");
    bar.style.cssText = "position:sticky;top:0;z-index:20;background:#161B22;padding:10px 16px;border-bottom:1px solid #30363D;display:flex;flex-wrap:wrap;gap:8px;align-items:center;";
    const ttl = document.createElement("strong");
    ttl.style.marginRight = "auto";
    ttl.textContent = `TreeLens CSV (${csvData.rows.length} rows · ${csvData.headers.length} cols)`;

    const searchInp = document.createElement("input");
    searchInp.type = "search";
    searchInp.placeholder = "Filter rows...";
    searchInp.style.cssText = "border:1px solid #30363D;background:#0D1117;color:#E6EDF3;border-radius:9999px;padding:5px 12px;font-size:12px;width:190px;outline:none;";

    const btnStyle = "border:1px solid #30363D;background:#21262D;color:#E6EDF3;border-radius:9999px;padding:5px 12px;cursor:pointer;font-weight:600;font-size:12px;";
    const rawBtn = document.createElement("button");
    rawBtn.textContent = "Raw";
    rawBtn.style.cssText = btnStyle;

    const resetCsvBtn = document.createElement("button");
    resetCsvBtn.textContent = "Reset";
    resetCsvBtn.style.cssText = btnStyle;

    bar.append(ttl, searchInp, resetCsvBtn, rawBtn);

    const wrap = document.createElement("div");
    wrap.style.cssText = "padding:16px;overflow:auto;";
    const tbl = document.createElement("table");
    tbl.style.cssText = "border-collapse:collapse;width:100%;font-size:12.5px;";
    const thead = document.createElement("thead");
    const thr = document.createElement("tr");
    const tbody = document.createElement("tbody");

    const moreBar = document.createElement("div");
    moreBar.style.cssText = "padding:12px 0;text-align:center;";

    let sortCol = -1;
    let sortAsc = true;
    let rowLimit = 500;
    let filterText = "";

    function renderRows() {
      tbody.textContent = "";
      moreBar.textContent = "";
      const q = filterText.trim().toLowerCase();
      const filtered = q
        ? csvData.rows.filter((r) => r.some((cell) => String(cell ?? "").toLowerCase().includes(q)))
        : csvData.rows;

      const slice = filtered.slice(0, rowLimit);
      slice.forEach((r) => {
        const tr = document.createElement("tr");
        csvData.headers.forEach((_, idx) => {
          const td = document.createElement("td");
          td.style.cssText = "border:1px solid #30363D;padding:6px 10px;white-space:pre-wrap;vertical-align:top;";
          td.textContent = r[idx] ?? "";
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });

      if (filtered.length > rowLimit) {
        const moreBtn = document.createElement("button");
        moreBtn.style.cssText = btnStyle;
        moreBtn.textContent = `Show +500 more (${filtered.length - rowLimit} remaining)`;
        moreBtn.addEventListener("click", () => {
          rowLimit += 500;
          renderRows();
        });
        moreBar.appendChild(moreBtn);
      }
      ttl.textContent = q
        ? `TreeLens CSV (${filtered.length} / ${csvData.rows.length} rows)`
        : `TreeLens CSV (${csvData.rows.length} rows · ${csvData.headers.length} cols)`;
    }

    csvData.headers.forEach((h, idx) => {
      const th = document.createElement("th");
      th.style.cssText = "border:1px solid #30363D;padding:7px 10px;background:#161B22;text-align:left;cursor:pointer;white-space:nowrap;";
      th.textContent = `${h} ↕`;
      th.addEventListener("click", () => {
        sortAsc = sortCol === idx ? !sortAsc : true;
        sortCol = idx;
        csvData.rows.sort((a, b) =>
          (sortAsc ? 1 : -1) * String(a[idx] || "").localeCompare(String(b[idx] || ""), undefined, { numeric: true })
        );
        renderRows();
      });
      thr.appendChild(th);
    });

    thead.appendChild(thr);
    tbl.append(thead, tbody);
    wrap.append(tbl, moreBar);

    const rawPre = document.createElement("pre");
    rawPre.style.cssText = "display:none;padding:16px;white-space:pre-wrap;";
    rawPre.textContent = raw;

    searchInp.addEventListener("input", () => {
      filterText = searchInp.value;
      rowLimit = 500;
      renderRows();
    });

    const originalRows = csvData.rows.map((r) => [...r]);
    resetCsvBtn.addEventListener("click", () => {
      searchInp.value = "";
      filterText = "";
      sortCol = -1;
      sortAsc = true;
      rowLimit = 500;
      csvData.rows = originalRows.map((r) => [...r]);
      rawPre.style.display = "none";
      wrap.style.display = "block";
      rawBtn.textContent = "Raw";
      renderRows();
    });

    rawBtn.addEventListener("click", () => {
      const showRaw = rawPre.style.display === "none";
      rawPre.style.display = showRaw ? "block" : "none";
      wrap.style.display = showRaw ? "none" : "block";
      rawBtn.textContent = showRaw ? "Table" : "Raw";
    });

    renderRows();
    document.body.append(bar, wrap, rawPre);
  }

  function formatPathSegment(parentPath, key, isArrayItem) {
    if (isArrayItem) return `${parentPath}[${key}]`;
    if (/^[a-zA-Z_$][\w$]*$/.test(key)) return `${parentPath}.${key}`;
    return `${parentPath}[${JSON.stringify(key)}]`;
  }

  function renderJsonViewer(raw, data) {
    document.body.textContent = "";
    document.body.style.cssText = "margin:0;background:#0D1117;color:#E6EDF3;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;";

    const bar = document.createElement("div");
    bar.style.cssText = "position:sticky;top:0;z-index:20;background:#161B22;padding:10px 16px;border-bottom:1px solid #30363D;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;";

    const title = document.createElement("strong");
    title.style.marginRight = "auto";
    title.textContent = "TreeLens JSON";

    const searchInp = document.createElement("input");
    searchInp.type = "search";
    searchInp.placeholder = "Search keys or values...";
    searchInp.style.cssText = "border:1px solid #30363D;background:#0D1117;color:#E6EDF3;border-radius:9999px;padding:5px 12px;font-size:12px;width:190px;outline:none;";

    const matchBadge = document.createElement("span");
    matchBadge.style.cssText = "font-size:11px;color:#8B949E;display:none;";

    const btnStyle = "border:1px solid #30363D;background:#21262D;color:#E6EDF3;border-radius:9999px;padding:5px 11px;cursor:pointer;font-weight:600;font-size:12px;";
    const makeBtn = (label) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = btnStyle;
      return b;
    };

    const expandBtn = makeBtn("Expand All");
    const collapseBtn = makeBtn("Collapse All");
    const rawBtn = makeBtn("Raw");
    const tsBtn = makeBtn("Copy TS Interface");
    const csvBtn = makeBtn("Export CSV");
    const copyBtn = makeBtn("Copy Pretty");
    const resetJsonBtn = makeBtn("Reset");

    if (!Array.isArray(data) || !data.length || typeof data[0] !== "object") {
      csvBtn.style.display = "none";
    }

    bar.append(title, searchInp, matchBadge, expandBtn, collapseBtn, resetJsonBtn, rawBtn, tsBtn, csvBtn, copyBtn);

    const treeBox = document.createElement("div");
    treeBox.style.padding = "16px 20px";

    const rawBox = document.createElement("pre");
    rawBox.style.cssText = "display:none;padding:16px 20px;white-space:pre-wrap;";
    rawBox.textContent = raw;

    const allDetails = [];
    const nodeEntries = [];

    function buildNode(val, key = null, path = "$", isArrayItem = false) {
      const wrap = document.createElement("div");
      wrap.style.marginLeft = key !== null ? "18px" : "0";

      if (val !== null && typeof val === "object") {
        const isArr = Array.isArray(val);
        const det = document.createElement("details");
        det.open = true;
        allDetails.push(det);

        const sum = document.createElement("summary");
        sum.style.cursor = "pointer";
        const entries = Object.entries(val);

        if (key !== null) {
          const ks = document.createElement("span");
          ks.style.cssText = "color:#79C0FF;cursor:pointer;";
          ks.textContent = isArrayItem ? `[${key}]` : key;
          ks.title = `Click to copy JSONPath: ${path}`;
          ks.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            navigator.clipboard.writeText(path).then(() => showPageToast(`Copied ${path}`)).catch(() => {});
          });
          sum.append(ks, document.createTextNode(`: ${isArr ? `[${entries.length}]` : `{${entries.length}}`}`));
        } else {
          sum.textContent = isArr ? `[${entries.length}]` : `{${entries.length}}`;
        }

        det.appendChild(sum);

        let renderedCount = 0;
        const CHUNK = 200;
        let moreBtnWrap = null;

        const renderChunk = () => {
          if (moreBtnWrap) {
            moreBtnWrap.remove();
            moreBtnWrap = null;
          }
          const end = Math.min(entries.length, renderedCount + CHUNK);
          for (let i = renderedCount; i < end; i++) {
            const [k, v] = entries[i];
            const childPath = formatPathSegment(path, k, isArr);
            det.appendChild(buildNode(v, k, childPath, isArr));
          }
          renderedCount = end;
          if (renderedCount < entries.length) {
            moreBtnWrap = document.createElement("div");
            moreBtnWrap.style.margin = "6px 0 6px 18px";
            const moreBtn = makeBtn(`Show +${Math.min(CHUNK, entries.length - renderedCount)} more (${entries.length - renderedCount} left)`);
            moreBtn.addEventListener("click", renderChunk);
            moreBtnWrap.appendChild(moreBtn);
            det.appendChild(moreBtnWrap);
          }
        };

        renderChunk();
        wrap.appendChild(det);
        nodeEntries.push({ el: wrap, det, key: key !== null ? String(key) : "", valText: "", path });
      } else {
        const line = document.createElement("div");
        if (key !== null) {
          const ks = document.createElement("span");
          ks.style.cssText = "color:#79C0FF;cursor:pointer;";
          ks.textContent = isArrayItem ? `[${key}]: ` : `${key}: `;
          ks.title = `Click to copy JSONPath: ${path}`;
          ks.addEventListener("click", () => {
            navigator.clipboard.writeText(path).then(() => showPageToast(`Copied ${path}`)).catch(() => {});
          });
          line.appendChild(ks);
        }
        const vs = document.createElement("span");
        vs.style.color = typeof val === "string" ? "#7EE787" : typeof val === "number" ? "#FFA657" : "#D2A8FF";
        const valText = JSON.stringify(val);
        vs.textContent = valText;
        vs.title = `Path: ${path}`;
        line.appendChild(vs);
        wrap.appendChild(line);
        nodeEntries.push({ el: line, det: null, key: key !== null ? String(key) : "", valText, path });
      }
      return wrap;
    }

    treeBox.appendChild(buildNode(data, null, "$", false));
    document.body.append(bar, treeBox, rawBox);

    expandBtn.addEventListener("click", () => {
      allDetails.forEach((d) => { d.open = true; });
    });

    collapseBtn.addEventListener("click", () => {
      allDetails.forEach((d, idx) => { d.open = idx === 0; });
    });

    searchInp.addEventListener("input", () => {
      const q = searchInp.value.trim().toLowerCase();
      let matches = 0;
      nodeEntries.forEach((entry) => {
        if (!entry.det) {
          const hit = q && (entry.key.toLowerCase().includes(q) || entry.valText.toLowerCase().includes(q));
          entry.el.style.background = hit ? "rgba(88, 166, 255, 0.22)" : "";
          entry.el.style.borderRadius = hit ? "4px" : "";
          if (hit) {
            matches++;
            let p = entry.el.parentElement;
            while (p && p !== treeBox) {
              if (p.tagName === "DETAILS") p.open = true;
              p = p.parentElement;
            }
          }
        }
      });
      if (q) {
        matchBadge.style.display = "inline";
        matchBadge.textContent = `${matches} match${matches === 1 ? "" : "es"}`;
      } else {
        matchBadge.style.display = "none";
      }
    });

    rawBtn.addEventListener("click", () => {
      const showRaw = rawBox.style.display === "none";
      rawBox.style.display = showRaw ? "block" : "none";
      treeBox.style.display = showRaw ? "none" : "block";
      rawBtn.textContent = showRaw ? "Tree" : "Raw";
    });

    resetJsonBtn.addEventListener("click", () => {
      searchInp.value = "";
      matchBadge.style.display = "none";
      rawBox.style.display = "none";
      treeBox.style.display = "block";
      rawBtn.textContent = "Raw";
      nodeEntries.forEach((n) => { n.el.style.display = ""; });
      allDetails.forEach((d) => { d.open = true; });
    });

    tsBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(core.inferTs(data));
        tsBtn.textContent = "Copied TS ✓";
        setTimeout(() => { tsBtn.textContent = "Copy TS Interface"; }, 1500);
      } catch {}
    });

    csvBtn.addEventListener("click", () => {
      const csv = core.jsonArrayToCsv(data);
      if (!csv) return;
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "treelens-export.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
        copyBtn.textContent = "Copied ✓";
        setTimeout(() => { copyBtn.textContent = "Copy Pretty"; }, 1500);
      } catch {}
    });
  }

  let formattedAlready = false;
  function tryRender(force = false) {
    if (formattedAlready) return { ok: true };
    const payload = detectPayload();
    if (!payload) return { ok: false, reason: "Not a raw JSON/CSV document" };
    formattedAlready = true;
    if (payload.kind === "csv") renderCsvViewer(payload.raw, payload.csvData);
    else renderJsonViewer(payload.raw, payload.data);
    return { ok: true, kind: payload.kind };
  }

  // Message handler for Popup inspection & manual activation
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;
    if (msg.type === "TL_INSPECT_TAB") {
      if (formattedAlready) {
        sendResponse({ ok: true, status: "active" });
        return;
      }
      const pre = findRawPre();
      const raw = pre ? pre.textContent.trim() : "";
      const payload = detectPayload();
      sendResponse({
        ok: Boolean(payload),
        kind: payload ? payload.kind : null,
        raw: raw.slice(0, 200000),
        contentType: document.contentType || ""
      });
      return;
    }
    if (msg.type === "TL_FORCE_RENDER") {
      const res = tryRender(true);
      sendResponse(res);
    }
  });

  // Auto-activate unless disabled globally or for this hostname
  const pre = findRawPre();
  if (!pre) return;
  chrome.storage.local.get(["tlEnabled", "tlDisabledHosts"], (res) => {
    const enabled = res.tlEnabled !== false;
    const disabledHosts = Array.isArray(res.tlDisabledHosts) ? res.tlDisabledHosts : [];
    if (!enabled || disabledHosts.includes(location.hostname)) return;
    tryRender(false);
  });
})();
