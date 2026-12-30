(function () {
  const { PS_CASES, PS_AUDIT } = window;
  const $ = (id) => document.getElementById(id);

  let currentCase = PS_CASES["PAY-4092"];
  let resolvedIds = {};
  let lastAudit = null;

  function setBtn(activeId) {
    ["btnC1", "btnC2", "btnC3"].forEach((id) => $(id).classList.toggle("active", id === activeId));
  }

  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render() {
    const base = PS_AUDIT.runAudit(currentCase);
    const active = base.findings.filter((f) => !resolvedIds[f.id]);
    const resolvedCount = base.findings.length - active.length;
    const totalPenalty = active.reduce((s, f) => s + f.penalty, 0);
    const safetyScore = Math.max(0, 100 - totalPenalty);
    const leakageBlocked = Math.min(base.totalInvoice, active.reduce((s, f) => s + f.leakage, 0));

    let band = "SAFE TO PAY";
    let bandColor = "emerald";
    if (safetyScore < 50) { band = "PAYMENT BLOCKED — FRAUD RISK"; bandColor = "crimson"; }
    else if (safetyScore < 85) { band = "HOLD — MANUAL REVIEW"; bandColor = "amber"; }

    lastAudit = { ...base, safetyScore, totalPenalty, leakageBlocked, active, band, bandColor, resolvedCount };

    const circumference = 2 * Math.PI * 56;
    const colors = { emerald: "#059669", amber: "#d97706", crimson: "#e11d48" };
    const arc = $("scoreArc");
    arc.style.strokeDasharray = circumference.toFixed(2);
    arc.style.strokeDashoffset = (circumference * (1 - safetyScore / 100)).toFixed(2);
    arc.style.stroke = colors[bandColor];

    $("scoreVal").textContent = safetyScore;
    $("scoreVal").style.color = colors[bandColor];
    const bEl = $("scoreBand");
    bEl.textContent = resolvedCount ? `${band} (${resolvedCount} RESOLVED)` : band;
    bEl.className = `band-pill ${bandColor}`;

    $("caseTitle").textContent = currentCase.label;
    $("caseDesc").textContent = currentCase.description;
    $("caseIdChip").textContent = currentCase.id;
    $("kvTotal").textContent = `₹${base.totalInvoice.toLocaleString("en-IN")}`;
    $("kvLeakage").textContent = `₹${leakageBlocked.toLocaleString("en-IN")}`;
    $("kvHits").textContent = `${active.length} / 8`;
    $("kvVendor").textContent = `••••${currentCase.vendorMaster.bankLast4}`;
    $("btnReset").classList.toggle("hidden", resolvedCount === 0);

    const passCount = base.ruleChecks.filter((r) => r.status === "PASS" || resolvedIds[r.id]).length;
    $("matrixChip").textContent = `${passCount} PASS/RESOLVED • ${8 - passCount} HOLD`;

    $("rulesGrid").innerHTML = base.ruleChecks
      .map((r) => {
        const isFixed = r.status === "HOLD" && resolvedIds[r.id];
        const cls = isFixed ? "fixed" : r.status.toLowerCase();
        const label = isFixed ? "FIXED" : r.status;
        return `
          <div class="r-tile ${cls}">
            <div class="rt-top"><span class="rt-id mono">${r.id}</span><span class="rt-st">${label}</span></div>
            <div class="rt-name">${r.name}</div>
            <div class="rt-sub">${r.status === "HOLD" ? (isFixed ? "Remediated" : `-${r.penalty} pts`) : "Verified"}</div>
          </div>`;
      })
      .join("");

    if (base.findings.length === 0) {
      $("findingsList").innerHTML = `
        <div class="clean-box">
          <strong>&#10003; All 8 Three-Way Match &amp; Fraud Rules Passed (100 / 100)</strong>
          <div style="font-size:12px; margin-top:4px;">Verified Vendor Master, exact PO/GRN/Invoice match, accurate GST, and Net-30 terms. Safe to pay.</div>
        </div>`;
    } else {
      $("findingsList").innerHTML = base.findings
        .map((f) => {
          const isRes = Boolean(resolvedIds[f.id]);
          return `
            <article class="fc ${f.severity} ${isRes ? "resolved" : ""}">
              <div class="fc-head">
                <div class="fc-title">${f.id} &bull; ${esc(f.name)} ${isRes ? "— Resolved" : ""}</div>
                <div class="fc-pen mono">-${f.penalty} pts</div>
              </div>
              <p class="fc-detail">${esc(f.detail)}</p>
              <div class="diff-row">
                <div class="diff-box">${esc(f.left)}</div>
                <div class="diff-box bad">${esc(f.right)}</div>
              </div>
              <div class="fc-foot">
                <div class="fc-act"><strong>AP Action:</strong> ${esc(f.action)}</div>
                <button class="btn-res ${isRes ? "done" : ""}" data-id="${f.id}">
                  ${isRes ? "&#10003; Resolved (Undo)" : `Mark Resolved (+${f.penalty})`}
                </button>
              </div>
            </article>`;
        })
        .join("");

      document.querySelectorAll(".btn-res").forEach((btn) => {
        btn.addEventListener("click", () => {
          resolvedIds[btn.dataset.id] = !resolvedIds[btn.dataset.id];
          render();
        });
      });
    }
  }

  function exportMemo() {
    if (!lastAudit) return;
    const rows = lastAudit.active
      .map(
        (f) => `<div style="border-left:4px solid #d97706;padding:10px 12px;margin:10px 0;background:#f8fafc;">
          <strong>${f.id} — ${esc(f.name)} (${f.severity}, -${f.penalty} pts)</strong><br/>
          <span style="font-size:12.5px;">${esc(f.detail)}</span><br/>
          <span style="font-size:12px;color:#0f766e;"><strong>Action:</strong> ${esc(f.action)}</span>
        </div>`
      )
      .join("");
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>PaySentry Memo ${lastAudit.caseId}</title></head>
      <body style="font-family:Segoe UI,Arial,sans-serif;max-width:780px;margin:30px auto;color:#0f172a;">
      <button onclick="window.print()" style="background:#0b1120;color:#fde68a;border:1px solid #d97706;padding:8px 14px;border-radius:6px;cursor:pointer;margin-bottom:14px;">Print / Save as PDF</button>
      <h2>PaySentry — CFO Pre-Payment Audit Memo (${lastAudit.caseId})</h2>
      <p><strong>Safety Score:</strong> ${lastAudit.safetyScore}/100 (${lastAudit.band}) &bull; <strong>Invoice Total:</strong> ₹${lastAudit.totalInvoice.toLocaleString("en-IN")} &bull; <strong>Leakage Flagged:</strong> ₹${lastAudit.leakageBlocked.toLocaleString("en-IN")}</p>
      ${rows || "<p><strong>All 8 checks passed. Cleared for disbursement.</strong></p>"}
      <p style="font-size:11px;color:#64748b;margin-top:20px;">Generated by PaySentry (Team ZeroFault). Verify bank changes out-of-band before releasing funds.</p>
      </body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  }

  $("btnC1").addEventListener("click", () => { currentCase = PS_CASES["PAY-4092"]; resolvedIds = {}; setBtn("btnC1"); render(); });
  $("btnC2").addEventListener("click", () => { currentCase = PS_CASES["PAY-4115"]; resolvedIds = {}; setBtn("btnC2"); render(); });
  $("btnC3").addEventListener("click", () => { currentCase = PS_CASES["PAY-4200"]; resolvedIds = {}; setBtn("btnC3"); render(); });
  $("btnReset").addEventListener("click", () => { resolvedIds = {}; render(); });
  $("btnMemo").addEventListener("click", exportMemo);

  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; $("btnInstall").classList.remove("hidden"); });
  $("btnInstall").addEventListener("click", async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $("btnInstall").classList.add("hidden"); });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) { navigator.serviceWorker.register("./sw.js").catch(() => {}); }

  render();
})();
