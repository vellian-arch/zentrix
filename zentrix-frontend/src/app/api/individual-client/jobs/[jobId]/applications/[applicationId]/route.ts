import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

export async function GET(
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

    const response = await fetch(
      `${apiUrl}/individual-client/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => ({
      message: "Unable to retrieve application.",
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
