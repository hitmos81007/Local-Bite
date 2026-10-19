# LocalBite — India Regulatory, Business & Compliance Checklist

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Jurisdiction**: Republic of India (Central, State & Municipal Regulations)  
**Classification**: Legal, Regulatory & Financial Compliance Ledger  

---

## 1. Statutory Corporate & Tax Registrations

| Compliance Requirement | Statutory Governing Body | Status | Action Required Prior to Live Operations |
| :--- | :--- | :--- | :--- |
| **Corporate Entity Incorporation** | Ministry of Corporate Affairs (MCA) | Required | Certificate of Incorporation (Private Limited Company or LLP). |
| **GST Registration (Regular)** | Central Board of Indirect Taxes and Customs (CBIC) | Required | Obtain GSTIN under applicable state jurisdiction. |
| **GST E-Commerce Operator (TCS)** | GST Act Section 52 | Required | Register as E-Commerce Operator for collecting Tax Collected at Source (TCS) on vendor supplies. |
| **PAN & TAN Allocation** | Income Tax Department | Required | Permanent Account Number & Tax Deduction Account Number for withholding taxes (TDS u/s 194-O). |

---

## 2. Food Safety & Vendor Compliance (FSSAI)

1. **Central FSSAI E-Commerce License**:
   - The LocalBite platform itself must hold a Central FSSAI License under the **E-Commerce Food Business Operator (FBO)** category as per Food Safety and Standards (Licensing and Registration of Food Businesses) Regulations.
2. **Vendor FSSAI Registration / Certification**:
   - **Petty Street Food Vendors** (Turnover < ₹12 Lakhs/year): Must possess a valid **FSSAI Registration Certificate** (Form A).
   - **Small/Medium Food Vendors** (Turnover ₹12–₹20 Crores/year): Must possess a **State FSSAI License** (Form B).
   - In-app vendor onboarding must mandate uploading the 14-digit FSSAI number and expiry date before stall activation.
3. **Street Vendor Municipal Verification**:
   - Street vendors must hold a Certificate of Vending issued by the local Town Vending Committee (TVC) under the **Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014**.

---

## 3. Financial, Banking & Payment Compliance (RBI Guidelines)

1. **Payment Aggregator Integration (Razorpay)**:
   - Compliance with Reserve Bank of India (RBI) Guidelines on Regulation of Payment Aggregators and Payment Gateways.
   - Merchant Account KYC: Full documentation submitted to Razorpay (Certificate of Incorporation, MOA/AOA, Board Resolution, Cancelled Cheque, Director KYC).
2. **Escrow & Nodal Account Settlement**:
   - Customer funds must route through an RBI-regulated Nodal/Escrow account.
   - T+1 or T+2 settlement cycles to vendor and rider accounts.
3. **Double-Entry Financial Auditing**:
   - All financial flows must be fully traceable in the platform's double-entry general ledger to substantiate GST TCS returns (GSTR-8) and Section 194-O TDS compliance.

---

## 4. Consumer Protection & Data Privacy

1. **Consumer Protection (E-Commerce) Rules, 2020**:
   - Prominently publish platform legal entity details, registered office address, and contact number.
   - Designate a **Grievance Officer** with acknowledged ticketing timeline (acknowledgment within 48 hours; resolution within 30 days).
   - Transparent pricing display: Breakdown of food price, delivery charge, packaging fee, platform fee, and GST.
2. **Digital Personal Data Protection Act (DPDP Act, 2023)**:
   - Clear, bilingual consent notices (English & Hindi) explaining phone number and location data usage.
   - Prohibition on sharing personal data with third parties without explicit affirmative consent.
   - Self-service mechanism for customer account deletion and data erasure.

---

## 5. Formal Legal Review Disclaimer

> [!IMPORTANT]
> This technical architecture is engineered to enforce compliance rules programmatically (e.g., FSSAI validation guards, integer tax calculations, TCS ledgers). However, technical readiness does NOT constitute legal approval. All regulatory, tax, and licensing items must be reviewed and formally signed off by qualified Indian legal and chartered accounting counsel prior to live customer launch.
