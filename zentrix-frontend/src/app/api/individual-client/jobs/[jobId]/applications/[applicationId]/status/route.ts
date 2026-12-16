import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

export async function PATCH(
  request: NextRequest,
  context: {
    params: Promise<{ jobId: string; applicationId: string }>;
  },
) {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("zentrix_access")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { message: "Authentication required." },
        { status: 401 },
      );
    }

    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 },
      );
    }

    const { jobId, applicationId } = await context.params;
    const body = await request.json();

    const response = await fetch(
      `${apiUrl}/individual-client/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}/status`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => ({
      message: "Unable to update application status.",
    }));

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { message: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
