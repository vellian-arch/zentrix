import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

const API_URL =
  process.env.BACKEND_URL || getBackendUrl();

type RouteContext = {
  params: Promise<{
    fileId: string;
  }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { fileId } = await context.params;

    if (!fileId) {
      return NextResponse.json(
        { message: "File ID is required." },
        { status: 400 },
      );
    }

    if (!API_URL) {
      return NextResponse.json(
        { message: "Backend API URL is not configured." },
        { status: 500 },
      );
    }

    const response = await fetch(
      `${API_URL.replace(/\/+$/, "")}/storage/public/${encodeURIComponent(fileId)}`,
      {
        method: "GET",
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => ({
      message: "Unable to retrieve public media.",
    }));

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to retrieve public media." },
      { status: 500 },
    );
  }
}