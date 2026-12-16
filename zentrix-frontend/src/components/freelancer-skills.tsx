/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type SkillProficiency =
  | "BEGINNER"
  | "INTERMEDIATE"
  | "ADVANCED"
  | "EXPERT";

type FreelancerSkill = {
  id: string;
  name: string;
  proficiency: SkillProficiency | null;
  yearsOfExperience: number | null;
};

type SkillForm = {
  name: string;
  proficiency: SkillProficiency | "";
  yearsOfExperience: string;
};

const emptyForm: SkillForm = {
  name: "",
  proficiency: "",
  yearsOfExperience: "",
};

const inputClass =
  "mt-2 w-full rounded-md border border-[#E4E8E5] bg-white px-3 py-2.5 text-sm text-[#1F2421] outline-none transition focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10";

const labelClass = "text-sm font-medium text-[#334155]";

const proficiencyOptions: SkillProficiency[] = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
  "EXPERT",
];

function getErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;

    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
  }

  return fallback;
}

export default function FreelancerSkills() {
  const [skills, setSkills] = useState<FreelancerSkill[]>([]);
  const [form, setForm] = useState<SkillForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/freelancer/skills", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to load your skills.")
        );
      }

      if (!Array.isArray(result)) {
        throw new Error("The Skills service returned an invalid response.");
      }

      setSkills(result as FreelancerSkill[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your skills."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSkills();
  }, [loadSkills]);

  function updateField<K extends keyof SkillForm>(
    field: K,
    value: SkillForm[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function startEditing(skill: FreelancerSkill) {
    setEditingId(skill.id);
    setForm({
      name: skill.name,
      proficiency: skill.proficiency ?? "",
      yearsOfExperience: skill.yearsOfExperience?.toString() ?? "",
    });
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const name = form.name.trim();

    if (name.length < 2 || name.length > 100) {
      setError("Skill name must contain between 2 and 100 characters.");
      setSaving(false);
      return;
    }

    let yearsOfExperience: number | undefined;

    if (form.yearsOfExperience !== "") {
      yearsOfExperience = Number(form.yearsOfExperience);

      if (
        !Number.isInteger(yearsOfExperience) ||
        yearsOfExperience < 0 ||
        yearsOfExperience > 60
      ) {
        setError("Years of experience must be a whole number from 0 to 60.");
        setSaving(false);
        return;
      }
    }

    const payload = {
      name,
      ...(form.proficiency ? { proficiency: form.proficiency } : {}),
      ...(yearsOfExperience !== undefined ? { yearsOfExperience } : {}),
    };

    try {
      const response = await fetch(
        editingId
          ? `/api/freelancer/skills/${encodeURIComponent(editingId)}`
          : "/api/freelancer/skills",
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to save your skill.")
        );
      }

      setSuccess(
        editingId ? "Skill updated successfully." : "Skill added successfully."
      );

      setForm(emptyForm);
      setEditingId(null);

      await loadSkills();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save your skill."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteSkill(skill: FreelancerSkill) {
    if (!window.confirm(`Are you sure you want to delete "${skill.name}"?`)) {
      return;
    }

    setDeletingId(skill.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/freelancer/skills/${encodeURIComponent(skill.id)}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to delete this skill.")
        );
      }

      setSkills((current) =>
        current.filter((item) => item.id !== skill.id)
      );

      if (editingId === skill.id) {
        setEditingId(null);
        setForm(emptyForm);
      }

      setSuccess("Skill deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete this skill."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="mt-8 rounded-lg border border-[#E4E8E5] bg-white p-6">
      <div>
        <p className="text-sm font-medium text-[#14A800]">
          PROFESSIONAL EXPERTISE
        </p>

        <h2 className="mt-2 text-xl font-semibold text-[#1F2421]">
          Skills
        </h2>

        <p className="mt-1 text-sm text-[#68736C]">
          Highlight the technologies, tools and professional skills you bring
          to projects.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-5 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      <div className="mt-6 border-t border-[#E4E8E5] pt-6">
        <h3 className="font-semibold text-[#1F2421]">
          {editingId ? "Edit skill" : "Add a skill"}
        </h3>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className={labelClass} htmlFor="skillName">
              Skill name
            </label>

            <input
              id="skillName"
              className={inputClass}
              minLength={2}
              maxLength={100}
              placeholder="e.g. TypeScript, React, Project Management"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="skillProficiency">
                Proficiency level
              </label>

              <select
                id="skillProficiency"
                className={inputClass}
                value={form.proficiency}
                onChange={(event) =>
                  updateField(
                    "proficiency",
                    event.target.value as SkillForm["proficiency"]
                  )
                }
              >
                <option value="">Select proficiency</option>

                {proficiencyOptions.map((option) => (
                  <option key={option} value={option}>
                    {option.charAt(0) + option.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor="skillYearsOfExperience">
                Years of experience
              </label>

              <input
                id="skillYearsOfExperience"
                type="number"
                min="0"
                max="60"
                step="1"
                className={inputClass}
                placeholder="e.g. 3"
                value={form.yearsOfExperience}
                onChange={(event) =>
                  updateField("yearsOfExperience", event.target.value)
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#1F2421] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1C3557] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save changes"
                  : "Add skill"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-md border border-[#E4E8E5] px-5 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F7F8F7]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="mt-8 border-t border-[#E4E8E5] pt-6">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-[#1F2421]">Your skills</h3>

          <span className="rounded-full bg-[#E7F0EB] px-3 py-1 text-xs font-semibold text-[#14A800]">
            {skills.length} {skills.length === 1 ? "skill" : "skills"}
          </span>
        </div>

        {loading ? (
          <p className="mt-5 text-sm text-[#68736C]">
            Loading your skills...
          </p>
        ) : skills.length === 0 ? (
          <div className="mt-5 rounded-md border border-dashed border-[#E4E8E5] p-6 text-center">
            <p className="text-sm font-medium text-[#334155]">
              No skills added yet.
            </p>

            <p className="mt-1 text-xs text-[#68736C]">
              Add your first skill using the form above.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E4E8E5]">
            {skills.map((skill) => (
              <div
                key={skill.id}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <h4 className="font-medium text-[#1F2421]">
                    {skill.name}
                  </h4>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {skill.proficiency && (
                      <span className="rounded-full bg-[#E7F0EB] px-2.5 py-1 text-xs font-medium text-[#14A800]">
                        {skill.proficiency.charAt(0) +
                          skill.proficiency.slice(1).toLowerCase()}
                      </span>
                    )}

                    {skill.yearsOfExperience !== null &&
                      skill.yearsOfExperience !== undefined && (
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#68736C]">
                          {skill.yearsOfExperience}{" "}
                          {skill.yearsOfExperience === 1 ? "year" : "years"}{" "}
                          experience
                        </span>
                      )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(skill)}
                    disabled={saving || deletingId !== null}
                    className="rounded-md border border-[#E4E8E5] px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F7F8F7] disabled:opacity-50"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteSkill(skill)}
                    disabled={deletingId !== null || saving}
                    className="rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingId === skill.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}