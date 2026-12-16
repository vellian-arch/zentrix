import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

type Context = {
  params: Promise<{ jobId: string }>;
};

async function forward(
  request: NextRequest,
  context: Context,
  method: "GET" | "PUT" | "DELETE"
) {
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
      `${apiUrl}/individual-client/jobs/${encodeURIComponent(jobId)}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(method === "PUT" ? { "Content-Type": "application/json" } : {}),
        },
        ...(method === "PUT" ? { body: await request.text() } : {}),
        cache: "no-store",
      }
    );

    const result = await response.json();
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to the project service." }, { status: 500 });
  }
}

export async function GET(request: NextRequest, context: Context) {
  return forward(request, context, "GET");
}

export async function PUT(request: NextRequest, context: Context) {
  return forward(request, context, "PUT");
}

export async function DELETE(request: NextRequest, context: Context) {
  return forward(request, context, "DELETE");
}