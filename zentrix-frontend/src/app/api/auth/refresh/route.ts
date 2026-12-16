import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get("zentrix_refresh")?.value;

  if (!refreshToken) {
    return NextResponse.json(
      { message: "Your session has expired. Please log in again." },
      { status: 401 }
    );
  }

  try {
    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 }
      );
    }

    const backendResponse = await fetch(`${apiUrl}/identity/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });

    const result = await backendResponse.json();

    if (
      !backendResponse.ok ||
      !result.accessToken ||
      !result.refreshToken
    ) {
      const response = NextResponse.json(
        { message: result.message ?? "Session refresh failed." },
        { status: backendResponse.status || 401 }
      );

      response.cookies.delete("zentrix_access");
      response.cookies.delete("zentrix_refresh");

      return response;
    }

    const response = NextResponse.json({
      message: result.message,
    });

    const secure = process.env.NODE_ENV === "production";

    response.cookies.set("zentrix_access", result.accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: result.expiresIn ?? 900,
    });

    response.cookies.set("zentrix_refresh", result.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: result.refreshTokenExpiresIn ?? 2592000,
    });

    return response;
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the authentication server." },
      { status: 500 }
    );
  }
}
