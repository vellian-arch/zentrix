import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

type RouteContext = {
  params: Promise<{
    organizationId: string;
    jobId: string;
    applicationId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { organizationId, jobId, applicationId } = await context.params;
  const accessToken = (await cookies()).get("zentrix_access")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  }

  const apiUrl = getBackendUrl();
  if (!apiUrl) {
    return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
  }

  try {
    const body = await request.json();
    const response = await fetch(
      `${apiUrl}/organization/${encodeURIComponent(organizationId)}/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}/status`,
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
    const text = await response.text();
    let result: unknown;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: "The application service returned an invalid response." };
    }
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to the application service." }, { status: 502 });
  }
}
