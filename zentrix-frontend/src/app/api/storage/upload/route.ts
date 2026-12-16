import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";
import { cookies } from "next/headers";

const ALLOWED_PURPOSES = [
  "PORTFOLIO_MEDIA",
  "PROJECT_ATTACHMENT",
] as const;

export async function POST(request: NextRequest) {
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

    const formData = await request.formData();
    const file = formData.get("file");
    const requestedPurpose = formData.get("purpose");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "Please select a file to upload." },
        { status: 400 }
      );
    }

    const purpose = requestedPurpose
      ? String(requestedPurpose)
      : "PORTFOLIO_MEDIA";

    if (!ALLOWED_PURPOSES.includes(
      purpose as (typeof ALLOWED_PURPOSES)[number]
    )) {
      return NextResponse.json(
        { message: "Invalid upload purpose." },
        { status: 400 }
      );
    }

    const backendFormData = new FormData();
    backendFormData.append("file", file);
    backendFormData.append("purpose", purpose);

    const backendResponse = await fetch(`${apiUrl}/storage/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: backendFormData,
      cache: "no-store",
    });

    const result = await backendResponse.json();

    return NextResponse.json(result, {
      status: backendResponse.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to upload the file." },
      { status: 500 }
    );
  }
}