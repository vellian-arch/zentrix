import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

async function forward(request: NextRequest, method: "GET" | "POST") {
  try {
    const token = (await cookies()).get("zentrix_access")?.value;
    if (!token) {
      return NextResponse.json({ message: "Authentication required." }, { status: 401 });
    }

    const apiUrl = getBackendUrl();
    if (!apiUrl) {
      return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
    }

    const query = request.nextUrl.searchParams.toString();
    const response = await fetch(
      `${apiUrl}/individual-client/jobs${query ? `?${query}` : ""}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
        },
        ...(method === "POST" ? { body: await request.text() } : {}),
        cache: "no-store",
      }
    );

    const result = await response.json();
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to the project service." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return forward(request, "GET");
}

export async function POST(request: NextRequest) {
  return forward(request, "POST");
}
