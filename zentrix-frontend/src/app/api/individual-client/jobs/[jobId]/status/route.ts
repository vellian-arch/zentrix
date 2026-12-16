import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

type Context = {
  params: Promise<{ jobId: string }>;
};

export async function PUT(request: NextRequest, context: Context) {
  try {
    const { jobId } = await context.params;
    const token = (await cookies()).get("zentrix_access")?.value;

    if (!token) {
      return NextResponse.json({ message: "Authentication required." }, { status: 401 });
    }

    const apiUrl = getBackendUrl();
    if (!apiUrl) {
      return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
    }

    const response = await fetch(
      `${apiUrl}/individual-client/jobs/${encodeURIComponent(jobId)}/status`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: await request.text(),
        cache: "no-store",
      }
    );

    const result = await response.json();
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to update project status." }, { status: 500 });
  }
}