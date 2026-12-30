/**
 * PaySentry — Synthetic SMB B2B Accounts Payable Cases
 */

window.PS_CASES = {
  "PAY-4092": {
    id: "PAY-4092",
    label: "BEC Bank Hijack + Overbill",
    description: "Vendor impersonation, altered bank account, PO price inflation, GRN short-ship, duplicate & tax error.",
    vendorMaster: {
      name: "Apex Industrial Supplies Pvt Ltd",
      domain: "apexsupplies.in",
      bankLast4: "4821",
      ifsc: "HDFC0001122",
      contractTermsDays: 30,
      approvalLimit: 100000
    },
    po: { poNo: "PO-2027-318", item: "Precision Bearing Kits", qty: 50, unitPrice: 1650 },
    grn: { grnNo: "GRN-8841", qtyReceived: 40 },
    invoice: {
      invNo: "INV-APX-904",
      date: "2027-02-14",
      vendorName: "Apex Industrial Suppl1es Pvt Ltd",
      senderDomain: "apexsuppl1es.in",
      bankLast4: "9910",
      ifsc: "ICIC0008844",
      qtyBilled: 50,
      unitPrice: 1850,
      taxRatePct: 18,
      taxBilled: 21500, // Should be 16650!
      dueDays: 3,
      duplicateRefMatch: true
    }
  },
  "PAY-4115": {
    id: "PAY-4115",
    label: "Duplicate & Split Structuring",
    description: "Same invoice submitted twice and priced right below the ₹1,00,000 CFO approval threshold.",
    vendorMaster: {
      name: "Nova Logistics LLP",
      domain: "novalogistics.in",
      bankLast4: "3307",
      ifsc: "SBIN0004455",
      contractTermsDays: 30,
      approvalLimit: 100000
    },
    po: { poNo: "PO-2027-402", item: "Regional Freight Batch #12", qty: 1, unitPrice: 84000 },
    grn: { grnNo: "GRN-8902", qtyReceived: 1 },
    invoice: {
      invNo: "INV-NVA-219",
      date: "2027-02-15",
      vendorName: "Nova Logistics LLP",
      senderDomain: "novalogistics.in",
      bankLast4: "3307",
      ifsc: "SBIN0004455",
      qtyBilled: 1,
      unitPrice: 84000,
      taxRatePct: 18,
      taxBilled: 15120,
      dueDays: 30,
      duplicateRefMatch: true
    }
  },
  "PAY-4200": {
    id: "PAY-4200",
    label: "Clean 3-Way Match (Control)",
    description: "Verified vendor master, exact PO/GRN/Invoice match, accurate GST, Net-30 terms.",
    vendorMaster: {
      name: "Kaveri Packaging Corp",
      domain: "kaveripack.in",
      bankLast4: "7742",
      ifsc: "AXIS0002211",
      contractTermsDays: 30,
      approvalLimit: 100000
    },
    po: { poNo: "PO-2027-501", item: "Corrugated Export Cartons", qty: 200, unitPrice: 220 },
    grn: { grnNo: "GRN-9015", qtyReceived: 200 },
    invoice: {
      invNo: "INV-KVR-411",
      date: "2027-02-16",
      vendorName: "Kaveri Packaging Corp",
      senderDomain: "kaveripack.in",
      bankLast4: "7742",
      ifsc: "AXIS0002211",
      qtyBilled: 200,
      unitPrice: 220,
      taxRatePct: 18,
      taxBilled: 7920,
      dueDays: 30,
      duplicateRefMatch: false
    }
  }
};
