import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

export async function GET(
  _request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { organizationId } = await context.params;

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
      `${apiUrl}/organization/${encodeURIComponent(organizationId)}/hiring-dashboard?recentLimit=10`,
      {
        method: "GET",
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
      { message: "Unable to retrieve the company hiring dashboard." },
      { status: 500 }
    );
  }
}
