
import { getBackendUrl } from "@/lib/backend";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { message: "Verification token is required." },
        { status: 400 }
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
      `${apiUrl}/identity/verify-email?token=${encodeURIComponent(token)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    const result = await backendResponse.json();

    return NextResponse.json(
      {
        message:
          result.message ??
          (backendResponse.ok
            ? "Email verified successfully."
            : "Email verification failed."),
      },
      { status: backendResponse.status }
    );
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the verification server." },
      { status: 500 }
    );
  }
}
