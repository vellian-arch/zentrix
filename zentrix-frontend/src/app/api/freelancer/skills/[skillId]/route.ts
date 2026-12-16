import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

type RouteContext = {
  params: Promise<{
    skillId: string;
  }>;
};

async function forwardRequest(
  method: "GET" | "PUT" | "DELETE",
  skillId: string,
  body?: unknown
) {
  try {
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
      `${apiUrl}/freelancer/skills/${encodeURIComponent(skillId)}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...(body !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        },
        ...(body !== undefined
          ? { body: JSON.stringify(body) }
          : {}),
        cache: "no-store",
      }
    );

    const result = await backendResponse.json();

    return NextResponse.json(result, {
      status: backendResponse.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the Skills service." },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  const { skillId } = await context.params;
  return forwardRequest("GET", skillId);
}

export async function PUT(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { skillId } = await context.params;
    const body = await request.json();

    return forwardRequest("PUT", skillId, body);
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  const { skillId } = await context.params;
  return forwardRequest("DELETE", skillId);
}