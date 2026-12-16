import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getBackendUrl } from "@/lib/backend";

export type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "FREELANCER" | "COMPANY" | "INDIVIDUAL_CLIENT" | "ADMIN";
  status: string;
  emailVerified: boolean;
};

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("zentrix_access")?.value;

  if (!accessToken) return null;

  const apiUrl = getBackendUrl();

  if (!apiUrl) {
    throw new Error("API configuration is missing.");
  }

  const response = await fetch(`${apiUrl}/identity/profile`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (response.status === 401) return null;

  if (!response.ok) {
    throw new Error("Unable to verify your account.");
  }

  const result = await response.json();

  if (!result.user) {
    throw new Error("Invalid account response.");
  }

  return result.user as AuthUser;
}

export async function requireRole(
  allowedRoles: AuthUser["role"][]
): Promise<AuthUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  if (!allowedRoles.includes(user.role)) {
    if (user.role === "FREELANCER") redirect("/dashboard");
    if (user.role === "COMPANY") redirect("/company");
    if (user.role === "INDIVIDUAL_CLIENT") {
      redirect("/individual-client");
    }
    redirect("/");
  }

  return user;
}
