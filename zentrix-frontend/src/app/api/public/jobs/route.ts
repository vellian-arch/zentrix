import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function GET(request: NextRequest) {
  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return NextResponse.json(
      { message: "Backend API URL is not configured." },
      { status: 500 }
    );
  }

  const query = request.nextUrl.searchParams.toString();

  try {
    const response = await fetch(
      `${backendUrl}/public/jobs${query ? `?${query}` : ""}`,
      { cache: "no-store" }
    );
    const result = await response.json();

    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the job service." },
      { status: 502 }
    );
  }
}
