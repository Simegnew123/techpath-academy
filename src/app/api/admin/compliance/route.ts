import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/store";
import { getOrgComplianceReport, complianceMembersCsv, complianceCertificatesCsv, complianceFindingsCsv, exportCompliancePdf } from "@/lib/compliance";

/**
 * GET /api/admin/compliance?orgId=xxx
 *   ?format=csv&section=members|certificates|findings  → CSV download
 *
 * Admin only. Returns a compliance evidence pack for one organization:
 * training matrix, certificate validity, security findings, SLA tickets,
 * and ISO 27001 / PCI-DSS / NIST CSF framework mapping.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const orgId = req.nextUrl.searchParams.get("orgId");
  if (!orgId) return NextResponse.json({ error: "orgId required" }, { status: 400 });

  const report = getOrgComplianceReport(orgId);
  if (!report) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

  const format = req.nextUrl.searchParams.get("format");
  const section = req.nextUrl.searchParams.get("section");

  if (format === "pdf") {
    const pdf = exportCompliancePdf(report, { generatedBy: user.name });
    createAuditLog({
      userId: user.id,
      userName: user.name,
      action: "EXPORT_DATA",
      entity: "compliance",
      entityId: `${orgId}:pdf`,
      details: `Exported compliance evidence pack PDF for ${report.organization.name}`,
    });
    const filename = `compliance-evidence-${orgId}-${new Date().toISOString().slice(0, 10)}.pdf`;
    return new NextResponse(pdf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  if (format === "csv") {
    let csv = "";
    let filename = "compliance.csv";
    if (section === "members") {
      csv = complianceMembersCsv(report);
      filename = `compliance-training-matrix-${orgId}.csv`;
    } else if (section === "certificates") {
      csv = complianceCertificatesCsv(report);
      filename = `compliance-certificates-${orgId}.csv`;
    } else if (section === "findings") {
      csv = complianceFindingsCsv(report);
      filename = `compliance-findings-${orgId}.csv`;
    } else {
      return NextResponse.json({ error: "Invalid section. Use members, certificates, or findings." }, { status: 400 });
    }

    createAuditLog({
      userId: user.id,
      userName: user.name,
      action: "EXPORT_DATA",
      entity: "compliance",
      entityId: `${orgId}:${section}`,
      details: `Exported ${section} compliance CSV for ${report.organization.name}`,
    });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  createAuditLog({
    userId: user.id,
    userName: user.name,
    action: "EXPORT_DATA",
    entity: "compliance",
    entityId: orgId,
    details: `Viewed compliance evidence pack for ${report.organization.name}`,
  });

  return NextResponse.json({ report });
}
