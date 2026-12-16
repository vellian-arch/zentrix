import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

type RouteContext = {
  params: Promise<{ applicationId: string }>;
};

async function forwardRequest(
  request: NextRequest,
  context: RouteContext,
  method: "GET" | "DELETE"
) {
  try {
    const { applicationId } = await context.params;

    const cookieStore = await cookies();
    const accessToken = cookieStore.get("zentrix_access")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { message: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 }
      );
    }

    const backendResponse = await fetch(
      `${apiUrl}/freelancer/applications/${encodeURIComponent(applicationId)}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      }
    );

    const result = await backendResponse.json();

    return NextResponse.json(result, {
      status: backendResponse.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the application service." },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  return forwardRequest(request, context, "GET");
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  return forwardRequest(request, context, "DELETE");
}
