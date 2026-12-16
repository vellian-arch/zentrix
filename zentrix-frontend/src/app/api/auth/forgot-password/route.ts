
import { getBackendUrl } from "@/lib/backend";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (
      typeof body.email !== "string" ||
      !body.email.trim()
    ) {
      return NextResponse.json(
        { message: "A valid email address is required." },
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
      `${apiUrl}/identity/forgot-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: body.email.trim(),
        }),
        cache: "no-store",
      }
    );

    const result = await backendResponse.json();

    return NextResponse.json(
      {
        message:
          result.message ?? "If the account exists, password reset instructions will be sent.",
      },
      { status: backendResponse.status }
    );
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the password reset server." },
      { status: 500 }
    );
  }
}
