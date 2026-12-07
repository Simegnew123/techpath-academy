// POST /api/lab-tools/[id]/launch
// Launches a lab tool — checks enrollment + prerequisites, creates a session,
// returns signed launch token + launch URL (never raw URLs).
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getLabToolById,
  checkLabAccess,
  launchLabTool,
  LAB_TYPE_META,
} from "@/lib/labTools";
import { buildLTIOIDCRedirect, buildLTIIdToken } from "@/lib/lti";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
  }

  const tool = getLabToolById(id);
  if (!tool || !tool.isActive) {
    return NextResponse.json({ error: "Lab tool not found." }, { status: 404 });
  }

  // Access control
  const access = checkLabAccess(user.id, tool);
  if (!access.allowed) {
    return NextResponse.json({ error: access.reason }, { status: 403 });
  }

  // Create session + signed token
  const session = launchLabTool(user.id, tool);

  // Build launch response based on tool type
  let launchData: Record<string, unknown> = {
    sessionId: session.id,
    type: tool.type,
    typeMeta: LAB_TYPE_META[tool.type],
    scopeNote: tool.scopeNote,
    expectedMinutes: tool.expectedMinutes,
  };

  switch (tool.type) {
    case "browser_embedded": {
      // Append signed token to URL (not raw URL — token is HMAC-signed, 4h expiry)
      const sep = tool.launchUrl.includes("?") ? "&" : "?";
      launchData = {
        ...launchData,
        launchUrl: `${tool.launchUrl}${sep}tpa_token=${session.launchToken}`,
        iframeAllowed: tool.iframeAllowed,
        openInNewTab: !tool.iframeAllowed,
      };
      break;
    }

    case "external_sso": {
      const sep = tool.launchUrl.includes("?") ? "&" : "?";
      launchData = {
        ...launchData,
        launchUrl: `${tool.launchUrl}${sep}tpa_token=${session.launchToken}&tpa_user=${encodeURIComponent(user.name)}`,
        iframeAllowed: false,
        openInNewTab: true,
      };
      break;
    }

    case "lti": {
      if (!tool.ltiConfig) {
        return NextResponse.json(
          { error: "LTI configuration missing for this tool." },
          { status: 500 }
        );
      }
      const platformIss = process.env.NEXT_PUBLIC_BASE_URL || `https://${req.headers.get("host")}`;
      const oidc = buildLTIOIDCRedirect({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role as "student" | "instructor" | "admin",
        courseId: tool.courseId,
        courseTitle: "", // filled by caller if needed
        toolId: tool.id,
        toolName: tool.name,
        deploymentId: tool.ltiConfig.deploymentId,
        loginUrl: tool.ltiConfig.platformUrl,
        platformIss,
        targetLinkUri: tool.launchUrl,
      });
      launchData = {
        ...launchData,
        oidcRedirect: oidc,
        iframeAllowed: tool.iframeAllowed,
        openInNewTab: !tool.iframeAllowed,
      };
      break;
    }

    case "local_kit": {
      launchData = {
        ...launchData,
        environmentSpec: tool.environmentSpec,
        guideContent: tool.guideContent,
        iframeAllowed: false,
        openInNewTab: false,
      };
      break;
    }

    case "downloadable_guide": {
      launchData = {
        ...launchData,
        guideContent: tool.guideContent,
        guideUrl: tool.launchUrl || undefined,
        iframeAllowed: false,
        openInNewTab: false,
      };
      break;
    }
  }

  return NextResponse.json({ success: true, session, launch: launchData });
}
