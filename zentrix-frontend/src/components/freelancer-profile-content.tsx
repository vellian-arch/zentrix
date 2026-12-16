"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { AuthUser } from "@/lib/auth";
import FreelancerSkills from "@/components/freelancer-skills";
import FreelancerPortfolio from "@/components/freelancer-portfolio";
type FreelancerProfile = {
  id: string;
  headline?: string | null;
  bio?: string | null;
  professionalTitle?: string | null;
  country?: string | null;
  city?: string | null;
  timezone?: string | null;
  website?: string | null;
  linkedInUrl?: string | null;
  githubUrl?: string | null;
  yearsOfExperience?: number | null;
  hourlyRate?: number | string | null;
  currency?: string | null;
  availability?: boolean;
  profileVisibility?: boolean;
};

type ProfileForm = {
  headline: string;
  professionalTitle: string;
  bio: string;
  country: string;
  city: string;
  timezone: string;
  website: string;
  linkedInUrl: string;
  githubUrl: string;
  yearsOfExperience: string;
  hourlyRate: string;
  currency: string;
  availability: boolean;
  profileVisibility: boolean;
};

const emptyForm: ProfileForm = {
  headline: "",
  professionalTitle: "",
  bio: "",
  country: "",
  city: "",
  timezone: "",
  website: "",
  linkedInUrl: "",
  githubUrl: "",
  yearsOfExperience: "",
  hourlyRate: "",
  currency: "USD",
  availability: true,
  profileVisibility: true,
};

const inputClass =
  "mt-2 w-full rounded-md border border-[#E4E8E5] bg-white px-3 py-2.5 text-sm text-[#1F2421] outline-none transition focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10";

const labelClass = "text-sm font-medium text-[#334155]";

function getErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;

    if (typeof message === "string") return message;

    if (Array.isArray(message)) return message.join(", ");
  }

  return fallback;
}

export default function FreelancerProfileContent({
  user,
}: {
  user: AuthUser;
}) {
  const [profile, setProfile] = useState<FreelancerProfile | null>(null);
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const response = await fetch("/api/freelancer/profile", {
          method: "GET",
          cache: "no-store",
        });

        const result = await response.json();

        if (!active) return;

        if (response.status === 404) {
          setProfile(null);
          setForm(emptyForm);
          return;
        }

        if (!response.ok) {
          throw new Error(
            getErrorMessage(result, "Unable to load your profile.")
          );
        }

        const data = result as FreelancerProfile;

        setProfile(data);

        setForm({
          headline: data.headline ?? "",
          professionalTitle: data.professionalTitle ?? "",
          bio: data.bio ?? "",
          country: data.country ?? "",
          city: data.city ?? "",
          timezone: data.timezone ?? "",
          website: data.website ?? "",
          linkedInUrl: data.linkedInUrl ?? "",
          githubUrl: data.githubUrl ?? "",
          yearsOfExperience: data.yearsOfExperience?.toString() ?? "",
          hourlyRate: data.hourlyRate?.toString() ?? "",
          currency: data.currency ?? "USD",
          availability: data.availability ?? true,
          profileVisibility: data.profileVisibility ?? true,
        });
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your profile."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof ProfileForm>(
    field: K,
    value: ProfileForm[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        headline: form.headline.trim(),
        professionalTitle: form.professionalTitle.trim(),
        bio: form.bio.trim(),
        country: form.country.trim(),
        city: form.city.trim(),
        timezone: form.timezone.trim(),

        website: form.website.trim() || undefined,
        linkedInUrl: form.linkedInUrl.trim() || undefined,
        githubUrl: form.githubUrl.trim() || undefined,

        yearsOfExperience:
          form.yearsOfExperience === ""
            ? undefined
            : Number(form.yearsOfExperience),

        hourlyRate:
          form.hourlyRate === ""
            ? undefined
            : Number(form.hourlyRate),

        currency: form.currency.trim().toUpperCase(),
        availability: form.availability,
        profileVisibility: form.profileVisibility,
      };

      if (
        payload.yearsOfExperience !== undefined &&
        (!Number.isInteger(payload.yearsOfExperience) ||
          payload.yearsOfExperience < 0 ||
          payload.yearsOfExperience > 60)
      ) {
        throw new Error("Years of experience must be between 0 and 60.");
      }

      if (
        payload.hourlyRate !== undefined &&
        (!Number.isFinite(payload.hourlyRate) ||
          payload.hourlyRate < 0)
      ) {
        throw new Error("Enter a valid hourly rate.");
      }

      if (payload.hourlyRate !== undefined && !payload.currency) {
        throw new Error(
          "Currency is required when an hourly rate is provided."
        );
      }

      const response = await fetch("/api/freelancer/profile", {
        method: profile ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to save your profile.")
        );
      }

      setProfile(result as FreelancerProfile);

      setSuccess(
        profile
          ? "Your profile has been updated successfully."
          : "Your freelancer profile has been created successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-lg border border-[#E4E8E5] bg-white p-8 text-center">
          <p className="text-sm text-[#68736C]">
            Loading your professional profile...
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-6 py-12">
      <div>
        <p className="text-sm font-medium text-[#14A800]">
          PROFESSIONAL PROFILE
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          Your freelancer profile
        </h1>

        <p className="mt-2 text-sm text-[#68736C]">
          Build your professional presence and showcase your expertise
          to potential clients.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <aside className="h-fit rounded-lg border border-[#E4E8E5] bg-white p-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E7F0EB] text-2xl font-bold text-[#14A800]">
            {user.firstName.charAt(0)}
            {user.lastName.charAt(0)}
          </div>

          <h2 className="mt-4 text-xl font-semibold">
            {user.firstName} {user.lastName}
          </h2>

          <p className="mt-1 break-all text-sm text-[#68736C]">
            {user.email}
          </p>

          <div className="mt-5 border-t border-[#E4E8E5] pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-[#68736C]">
              Account status
            </p>

            <p className="mt-1 text-sm font-medium">{user.status}</p>

            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-[#68736C]">
              Email verification
            </p>

            <p className="mt-1 text-sm font-medium">
              {user.emailVerified ? "Verified" : "Not verified"}
            </p>

            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-[#68736C]">
              Freelancer profile
            </p>

            <p className="mt-1 text-sm font-medium">
              {profile ? "Created" : "Not created"}
            </p>
          </div>
        </aside>

        <div className="rounded-lg border border-[#E4E8E5] bg-white p-6 lg:col-span-2">
          <div className="mb-6">
            <h2 className="text-lg font-semibold">
              Professional information
            </h2>

            <p className="mt-1 text-sm text-[#68736C]">
              Complete these details to help clients understand your expertise.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className={labelClass} htmlFor="headline">
                Professional headline
              </label>

              <input
                id="headline"
                className={inputClass}
                maxLength={180}
                placeholder="e.g. Full-stack developer specializing in React and Node.js"
                value={form.headline}
                onChange={(e) => updateField("headline", e.target.value)}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="professionalTitle">
                Professional title
              </label>

              <input
                id="professionalTitle"
                className={inputClass}
                maxLength={150}
                placeholder="e.g. Software Engineer"
                value={form.professionalTitle}
                onChange={(e) =>
                  updateField("professionalTitle", e.target.value)
                }
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="bio">
                About me
              </label>

              <textarea
                id="bio"
                className={inputClass}
                rows={6}
                maxLength={5000}
                placeholder="Describe your background, expertise and the value you bring to projects..."
                value={form.bio}
                onChange={(e) => updateField("bio", e.target.value)}
              />

              <p className="mt-1 text-right text-xs text-[#68736C]">
                {form.bio.length}/5000
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="country">
                  Country
                </label>

                <input
                  id="country"
                  className={inputClass}
                  maxLength={100}
                  value={form.country}
                  onChange={(e) => updateField("country", e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="city">
                  City
                </label>

                <input
                  id="city"
                  className={inputClass}
                  maxLength={100}
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="timezone">
                  Timezone
                </label>

                <input
                  id="timezone"
                  className={inputClass}
                  maxLength={100}
                  placeholder="e.g. Africa/Nairobi"
                  value={form.timezone}
                  onChange={(e) => updateField("timezone", e.target.value)}
                />
              </div>
            </div>

            <div className="border-t border-[#E4E8E5] pt-6">
              <h3 className="font-semibold">Professional links</h3>

              <div className="mt-4 space-y-4">
                <div>
                  <label className={labelClass} htmlFor="website">
                    Personal website
                  </label>

                  <input
                    id="website"
                    type="url"
                    className={inputClass}
                    placeholder="https://example.com"
                    value={form.website}
                    onChange={(e) => updateField("website", e.target.value)}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="linkedInUrl">
                    LinkedIn profile
                  </label>

                  <input
                    id="linkedInUrl"
                    type="url"
                    className={inputClass}
                    placeholder="https://linkedin.com/in/username"
                    value={form.linkedInUrl}
                    onChange={(e) =>
                      updateField("linkedInUrl", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="githubUrl">
                    GitHub profile
                  </label>

                  <input
                    id="githubUrl"
                    type="url"
                    className={inputClass}
                    placeholder="https://github.com/username"
                    value={form.githubUrl}
                    onChange={(e) => updateField("githubUrl", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#E4E8E5] pt-6">
              <h3 className="font-semibold">Experience and rate</h3>

              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="yearsOfExperience">
                    Years of experience
                  </label>

                  <input
                    id="yearsOfExperience"
                    type="number"
                    min="0"
                    max="60"
                    step="1"
                    className={inputClass}
                    value={form.yearsOfExperience}
                    onChange={(e) =>
                      updateField("yearsOfExperience", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="hourlyRate">
                    Hourly rate
                  </label>

                  <input
                    id="hourlyRate"
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputClass}
                    placeholder="e.g. 25"
                    value={form.hourlyRate}
                    onChange={(e) => updateField("hourlyRate", e.target.value)}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="currency">
                    Currency
                  </label>

                  <input
                    id="currency"
                    className={inputClass}
                    maxLength={3}
                    minLength={3}
                    placeholder="USD"
                    value={form.currency}
                    onChange={(e) =>
                      updateField("currency", e.target.value.toUpperCase())
                    }
                  />

                  <p className="mt-1 text-xs text-[#68736C]">
                    Use a three-letter currency code, such as USD or KES.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E4E8E5] pt-6">
              <h3 className="font-semibold">Profile settings</h3>

              <div className="mt-4 space-y-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[#14A800]"
                    checked={form.availability}
                    onChange={(e) =>
                      updateField("availability", e.target.checked)
                    }
                  />

                  <span>
                    <span className="block text-sm font-medium">
                      Available for work
                    </span>

                    <span className="mt-1 block text-xs text-[#68736C]">
                      Let clients know that you are accepting new projects.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[#14A800]"
                    checked={form.profileVisibility}
                    onChange={(e) =>
                      updateField("profileVisibility", e.target.checked)
                    }
                  />

                  <span>
                    <span className="block text-sm font-medium">
                      Public profile visibility
                    </span>

                    <span className="mt-1 block text-xs text-[#68736C]">
                      Allow your freelancer profile to be visible to clients.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <div className="border-t border-[#E4E8E5] pt-6">
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-[#1F2421] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1C3557] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Saving profile..."
                  : profile
                    ? "Save profile changes"
                    : "Create freelancer profile"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {profile ? (
        <FreelancerSkills />
      ) : (
        <div className="mt-8 rounded-lg border border-[#E4E8E5] bg-white p-6">
          <h2 className="font-semibold text-[#1F2421]">
            Your professional skills
          </h2>

          <p className="mt-2 text-sm text-[#68736C]">
            Create your freelancer profile first. You&apos;ll then be able to add,
            edit and manage your professional skills.
          </p>
        </div>
            )}

      {profile && (
        <div className="mt-8">
          <FreelancerPortfolio />
        </div>
      )}
    </section>
  );
}