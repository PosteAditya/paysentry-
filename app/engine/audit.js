/**
 * PaySentry — Deterministic 8-Rule 3-Way Match & B2B Payment Fraud Engine
 * Pure auditable logic: PO ↔ GRN ↔ Invoice ↔ Vendor Master.
 */

(function () {
  function runAudit(c) {
    const { vendorMaster: vm, po, grn, invoice: inv } = c;
    const subtotal = inv.qtyBilled * inv.unitPrice;
    const expectedTax = Math.round((subtotal * inv.taxRatePct) / 100);
    const totalInvoice = subtotal + inv.taxBilled;

    const findings = [];
    const ruleChecks = [];
    let leakageBlocked = 0;

    const addRule = (id, name, severity, penalty, triggered, detail, left, right, action, leakage = 0) => {
      ruleChecks.push({ id, name, severity, penalty, status: triggered ? "HOLD" : "PASS" });
      if (triggered) {
        leakageBlocked += leakage;
        findings.push({ id, name, severity, penalty, detail, left, right, action, leakage });
      }
    };

    // P1: PO <-> Invoice Price Variance
    const priceDiff = (inv.unitPrice - po.unitPrice) * inv.qtyBilled;
    addRule(
      "P1", "PO Price Variance", "CRITICAL", 25,
      inv.unitPrice > po.unitPrice,
      `Invoice unit price (₹${inv.unitPrice.toLocaleString("en-IN")}) exceeds PO price (₹${po.unitPrice.toLocaleString("en-IN")}), adding ₹${Math.max(0, priceDiff).toLocaleString("en-IN")}.`,
      `PO ${po.poNo}: ₹${po.unitPrice.toLocaleString("en-IN")}/unit`,
      `Invoice ${inv.invNo}: ₹${inv.unitPrice.toLocaleString("en-IN")}/unit`,
      "Hold payment and request revised credit note matching approved PO pricing.",
      Math.max(0, priceDiff)
    );

    // P2: GRN Quantity Mismatch
    const shortQty = inv.qtyBilled - grn.qtyReceived;
    const shortAmt = Math.max(0, shortQty) * po.unitPrice;
    addRule(
      "P2", "GRN Qty Mismatch", "HIGH", 20,
      inv.qtyBilled > grn.qtyReceived,
      `Invoice bills ${inv.qtyBilled} units, but Goods Receipt (${grn.grnNo}) verified only ${grn.qtyReceived} received (${shortQty} short).`,
      `GRN ${grn.grnNo}: ${grn.qtyReceived} units received`,
      `Invoice: ${inv.qtyBilled} units billed`,
      "Pay only for verified received quantity or wait for warehouse receipt update.",
      shortAmt
    );

    // P3: Duplicate Invoice Match
    addRule(
      "P3", "Duplicate Invoice", "CRITICAL", 25,
      Boolean(inv.duplicateRefMatch),
      `Invoice fingerprint (${inv.invNo} / ₹${totalInvoice.toLocaleString("en-IN")}) matches an existing payment run in AP history.`,
      `Prior AP Ledger: Duplicate hash detected`,
      `Current Submission: ${inv.invNo}`,
      "Block disbursement immediately until AP confirms prior invoice was not already paid.",
      inv.duplicateRefMatch ? totalInvoice : 0
    );

    // P4: Bank Account Change (BEC Risk)
    const bankChanged = inv.bankLast4 !== vm.bankLast4 || inv.ifsc !== vm.ifsc;
    addRule(
      "P4", "Bank Change (BEC)", "CRITICAL", 25,
      bankChanged,
      `Invoice bank account (••••${inv.bankLast4} / ${inv.ifsc}) differs from verified Vendor Master (••••${vm.bankLast4} / ${vm.ifsc}).`,
      `Vendor Master: ••••${vm.bankLast4} (${vm.ifsc})`,
      `Invoice Header: ••••${inv.bankLast4} (${inv.ifsc})`,
      "NEVER pay on email request. Call vendor on pre-saved phone number to verify bank change.",
      0
    );

    // P5: Lookalike Vendor Domain
    const domainMismatch = inv.senderDomain.toLowerCase() !== vm.domain.toLowerCase();
    addRule(
      "P5", "Lookalike Domain", "HIGH", 20,
      domainMismatch,
      `Sender domain "${inv.senderDomain}" does not match registered vendor domain "${vm.domain}" (spoofed lookalike risk).`,
      `Registered Domain: ${vm.domain}`,
      `Invoice Sender: ${inv.senderDomain}`,
      "Quarantine email and escalate to finance/IT security team before any vendor edit.",
      0
    );

    // P6: Approval Threshold Structuring
    const nearCap = totalInvoice >= vm.approvalLimit * 0.95 && totalInvoice <= vm.approvalLimit;
    addRule(
      "P6", "Split Structuring", "HIGH", 15,
      nearCap,
      `Total ₹${totalInvoice.toLocaleString("en-IN")} sits just below the ₹${vm.approvalLimit.toLocaleString("en-IN")} CFO approval threshold.`,
      `Approval Cap: ₹${vm.approvalLimit.toLocaleString("en-IN")}`,
      `Invoice Total: ₹${totalInvoice.toLocaleString("en-IN")}`,
      "Route for dual-signature review to prevent split-invoice approval bypass.",
      0
    );

    // P7: Compressed Payment Terms
    addRule(
      "P7", "Urgent Terms Shift", "MEDIUM", 10,
      inv.dueDays < vm.contractTermsDays,
      `Due in ${inv.dueDays} day(s) vs. contracted Net-${vm.contractTermsDays} terms—classic urgency pressure tactic.`,
      `Contract: Net-${vm.contractTermsDays} days`,
      `Invoice: Due in ${inv.dueDays} days`,
      "Override to contracted payment cycle unless CFO approves an emergency exception.",
      0
    );

    // P8: GST / Tax Calculation Error
    const taxDiff = Math.abs(inv.taxBilled - expectedTax);
    addRule(
      "P8", "Tax Math Mismatch", "MEDIUM", 10,
      taxDiff > 1,
      `Billed GST (₹${inv.taxBilled.toLocaleString("en-IN")}) does not match expected ${inv.taxRatePct}% GST (₹${expectedTax.toLocaleString("en-IN")}), variance ₹${taxDiff.toLocaleString("en-IN")}.`,
      `Expected (${inv.taxRatePct}%): ₹${expectedTax.toLocaleString("en-IN")}`,
      `Billed GST: ₹${inv.taxBilled.toLocaleString("en-IN")}`,
      "Request corrected GST-compliant tax invoice before ledger posting.",
      inv.taxBilled > expectedTax ? taxDiff : 0
    );

    const totalPenalty = findings.reduce((s, f) => s + f.penalty, 0);
    const safetyScore = Math.max(0, 100 - totalPenalty);
    leakageBlocked = Math.min(totalInvoice, leakageBlocked);

    let band = "SAFE TO PAY";
    let bandColor = "emerald";
    if (safetyScore < 50) {
      band = "PAYMENT BLOCKED — FRAUD RISK";
      bandColor = "crimson";
    } else if (safetyScore < 85) {
      band = "HOLD — MANUAL REVIEW";
      bandColor = "amber";
    }

    return {
      caseId: c.id,
      safetyScore,
      totalPenalty,
      totalInvoice,
      leakageBlocked,
      band,
      bandColor,
      findings,
      ruleChecks
    };
  }

  window.PS_AUDIT = { runAudit };
})();
