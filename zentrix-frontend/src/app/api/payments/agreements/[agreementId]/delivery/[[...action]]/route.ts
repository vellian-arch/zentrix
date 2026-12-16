import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

type RouteContext = {
  params: Promise<{
    agreementId: string;
    action?: string[];
  }>;
};

async function forwardRequest(
  request: NextRequest,
  context: RouteContext,
  method: "GET" | "PATCH" | "POST"
) {
  try {
    const { agreementId, action = [] } = await context.params;

    let endpoint = `/payments/agreements/${encodeURIComponent(agreementId)}/delivery`;

    if (method === "GET" && action.length === 0) {
      // Retrieve delivery details and submission history.
    } else if (
      method === "PATCH" &&
      action.length === 1 &&
      action[0] === "deadline"
    ) {
      endpoint += "/deadline";
    } else if (
      method === "POST" &&
      action.length === 1 &&
      action[0] === "submissions"
    ) {
      endpoint += "/submissions";
    } else if (
      method === "PATCH" &&
      action.length === 3 &&
      action[0] === "submissions" &&
      action[2] === "review"
    ) {
      endpoint += `/submissions/${encodeURIComponent(action[1])}/review`;
    } else {
      return NextResponse.json(
        { message: "Invalid project delivery endpoint." },
        { status: 404 }
      );
    }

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

    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
    };

    const options: RequestInit = {
      method,
      headers,
      cache: "no-store",
    };

    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      options.body = await request.text();
    }

    const backendResponse = await fetch(`${apiUrl}${endpoint}`, options);
    const responseText = await backendResponse.text();

    let result: unknown;

    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch {
      result = { message: responseText || "Request completed." };
    }

    return NextResponse.json(result, {
      status: backendResponse.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the project delivery service." },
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

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  return forwardRequest(request, context, "PATCH");
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  return forwardRequest(request, context, "POST");
}
