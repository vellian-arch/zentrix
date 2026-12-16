import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 }
      );
    }

    let backendResponse: Response;
    try {
      backendResponse = await fetch(`${apiUrl}/identity/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": request.headers.get("user-agent") ?? "",
          "X-Forwarded-For": request.headers.get("x-forwarded-for") ?? "",
        },
        body: JSON.stringify({
          email: body.email,
          password: body.password,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return NextResponse.json(
        { message: "Unable to reach the authentication server. Check BACKEND_URL and confirm the backend is running." },
        { status: 502 }
      );
    }

    let result: any;
    try {
      result = await backendResponse.json();
    } catch {
      return NextResponse.json(
        { message: "The authentication server returned an invalid response." },
        { status: 502 }
      );
    }

    if (!backendResponse.ok) {
      return NextResponse.json(
        { message: result.message ?? "Login failed." },
        { status: backendResponse.status }
      );
    }

    if (!result.accessToken || !result.refreshToken || !result.user) {
      return NextResponse.json(
        { message: "The authentication server returned an invalid response." },
        { status: 502 }
      );
    }

    const response = NextResponse.json({
      message: result.message,
      user: result.user,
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
