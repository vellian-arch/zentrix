import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get("zentrix_access")?.value;

  if (!accessToken) {
    return NextResponse.json(
      { message: "Authentication required." },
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

  try {
    const backendResponse = await fetch(`${apiUrl}/identity/profile`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    const result = await backendResponse.json();

    if (!backendResponse.ok) {
      const response = NextResponse.json(
        { message: result.message ?? "Authentication failed." },
        { status: backendResponse.status }
      );

      if (backendResponse.status === 401) {
        response.cookies.delete("zentrix_access");
        response.cookies.delete("zentrix_refresh");
      }

      return response;
    }

    if (!result.user) {
      return NextResponse.json(
        { message: "The authentication server returned an invalid account response." },
        { status: 502 }
      );
    }

    return NextResponse.json({ user: result.user });
  } catch {
    return NextResponse.json(
      { message: "Unable to verify your session." },
      { status: 502 }
    );
  }
}