"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Skill = {
  name: string;
  requiredProficiency: string;
};

type FormValues = {
  title: string;
  summary: string;
  description: string;
  responsibilities: string;
  qualifications: string;
  benefits: string;
  applicationInstructions: string;
  applicationMethod: string;
  openings: string;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  countryCode: string;
  city: string;
  location: string;
  compensationType: string;
  minimumBudget: string;
  maximumBudget: string;
  currency: string;
  salaryPeriod: string;
  applicationDeadline: string;
};

const initialValues: FormValues = {
  title: "",
  summary: "",
  description: "",
  responsibilities: "",
  qualifications: "",
  benefits: "",
  applicationInstructions: "",
  applicationMethod: "",
  openings: "1",
  employmentType: "FREELANCE",
  workArrangement: "REMOTE",
  experienceLevel: "INTERMEDIATE",
  countryCode: "",
  city: "",
  location: "",
  compensationType: "NEGOTIABLE",
  minimumBudget: "",
  maximumBudget: "",
  currency: "USD",
  salaryPeriod: "",
  applicationDeadline: "",
};

const inputClass =
  "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#14A800] focus:ring-2 focus:ring-blue-100";

const labelClass = "text-sm font-medium text-slate-700";

const employmentTypes = [
  ["FULL_TIME", "Full time"],
  ["PART_TIME", "Part time"],
  ["CONTRACT", "Contract"],
  ["FREELANCE", "Freelance"],
  ["INTERNSHIP", "Internship"],
  ["VOLUNTEER", "Volunteer"],
];

const arrangements = [
  ["REMOTE", "Remote"],
  ["HYBRID", "Hybrid"],
  ["ONSITE", "On-site"],
];

const experienceLevels = [
  ["ENTRY_LEVEL", "Entry level"],
  ["JUNIOR", "Junior"],
  ["INTERMEDIATE", "Intermediate"],
  ["SENIOR", "Senior"],
  ["EXPERT", "Expert"],
];

const compensationTypes = [
  ["FIXED", "Fixed price"],
  ["HOURLY", "Hourly"],
  ["RANGE", "Budget range"],
  ["NEGOTIABLE", "Negotiable"],
];

const proficiencyLevels = [
  ["BEGINNER", "Beginner"],
  ["INTERMEDIATE", "Intermediate"],
  ["ADVANCED", "Advanced"],
  ["EXPERT", "Expert"],
];

export default function IndividualClientJobForm() {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [minimumDeadline, setMinimumDeadline] = useState("");

  useEffect(() => {
    setMinimumDeadline(new Date().toISOString().slice(0, 10));
  }, []);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function addSkill() {
    const name = skillName.trim();

    if (!name) return;

    if (skills.length >= 30) {
      setError("You can add a maximum of 30 required skills.");
      return;
    }

    if (skills.some((skill) => skill.name.toLowerCase() === name.toLowerCase())) {
      setError("That skill has already been added.");
      return;
    }

    setSkills((current) => [
      ...current,
      {
        name,
        requiredProficiency: skillLevel,
      },
    ]);

    setSkillName("");
    setSkillLevel("");
    setError("");
  }

  function removeSkill(name: string) {
    setSkills((current) => current.filter((skill) => skill.name !== name));
  }

  function validate(publish: boolean) {
    if (values.title.trim().length < 3) {
      return "Project title must contain at least 3 characters.";
    }

    if (values.description.trim().length < 30) {
      return "Project description must contain at least 30 characters.";
    }

    if (!values.employmentType || !values.workArrangement || !values.experienceLevel) {
      return "Please select the employment type, work arrangement and experience level.";
    }

    if (
      values.minimumBudget &&
      values.maximumBudget &&
      Number(values.minimumBudget) > Number(values.maximumBudget)
    ) {
      return "Minimum budget cannot exceed maximum budget.";
    }

    if (
      (values.minimumBudget || values.maximumBudget) &&
      !values.currency.trim()
    ) {
      return "Please provide a currency when entering a budget.";
    }

    if (values.openings && (!Number.isInteger(Number(values.openings)) ||
      Number(values.openings) < 1 || Number(values.openings) > 1000)) {
      return "Number of openings must be between 1 and 1000.";
    }

    if (values.applicationDeadline) {
      const deadline = new Date(`${values.applicationDeadline}T23:59:59`);
      if (deadline <= new Date()) {
        return "Application deadline must be in the future.";
      }
    }

    if (
      publish &&
      values.workArrangement !== "REMOTE" &&
      !values.city.trim() &&
      !values.location.trim()
    ) {
      return "Please provide a city or location for hybrid and on-site projects.";
    }

    return "";
  }

  async function submit(publish: boolean) {
    setError("");
    setNotice("");

    const validationError = validate(publish);

    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);

    const payload: Record<string, unknown> = {
      title: values.title.trim(),
      description: values.description.trim(),
      employmentType: values.employmentType,
      workArrangement: values.workArrangement,
      experienceLevel: values.experienceLevel,
      isRemote: values.workArrangement === "REMOTE",
      openings: Number(values.openings || 1),
      compensationType: values.compensationType,
      requiredSkills: skills.map((skill) => ({
        name: skill.name,
        ...(skill.requiredProficiency
          ? { requiredProficiency: skill.requiredProficiency }
          : {}),
      })),
    };

    const optionalStrings: (keyof FormValues)[] = [
      "summary",
      "responsibilities",
      "qualifications",
      "benefits",
      "applicationInstructions",
      "applicationMethod",
      "countryCode",
      "city",
      "location",
      "currency",
      "salaryPeriod",
      "applicationDeadline",
    ];

    for (const key of optionalStrings) {
      const value = values[key].trim();
      if (value) {
        payload[key] = key === "countryCode" || key === "currency"
          ? value.toUpperCase()
          : value;
      }
    }

    if (values.minimumBudget !== "") {
      payload.minimumBudget = Number(values.minimumBudget);
    }

    if (values.maximumBudget !== "") {
      payload.maximumBudget = Number(values.maximumBudget);
    }

    try {
      const response = await fetch("/api/individual-client/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to create the project."
        );
      }

      const jobId = result.job?.id;

      if (!jobId) {
        throw new Error("The project was created, but no project ID was returned.");
      }

      if (publish) {
        const publishResponse = await fetch(
          `/api/individual-client/jobs/${jobId}/status`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "PUBLISHED" }),
          }
        );

        const publishResult = await publishResponse.json();

        if (!publishResponse.ok) {
          setNotice(
            "Your project was saved as a draft, but publishing failed: " +
            (typeof publishResult.message === "string"
              ? publishResult.message
              : "Please publish it from My Projects.")
          );
          return;
        }
      }

      router.push("/individual-client/jobs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-[#14A800]">
          Individual client workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1F2421]">
          Post a project
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Describe the work, define your requirements and connect with skilled freelancers.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {notice}
          <a href="/individual-client/jobs" className="ml-2 font-semibold underline">
            Go to My Projects
          </a>
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(false);
        }}
        className="space-y-7"
      >
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1F2421]">Project details</h2>
          <p className="mt-1 text-sm text-slate-500">
            Give freelancers a clear understanding of the work.
          </p>

          <div className="mt-6 space-y-5">
            <label className="block">
              <span className={labelClass}>Project title *</span>
              <input
                className={inputClass}
                maxLength={180}
                required
                value={values.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder="e.g. Build a responsive e-commerce website"
              />
            </label>

            <label className="block">
              <span className={labelClass}>Short summary</span>
              <input
                className={inputClass}
                maxLength={500}
                value={values.summary}
                onChange={(e) => update("summary", e.target.value)}
                placeholder="A short overview of your project"
              />
            </label>

            <label className="block">
              <span className={labelClass}>Project description *</span>
              <textarea
                className={inputClass}
                rows={6}
                minLength={30}
                required
                value={values.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Explain what you want built, the problem it solves and what success looks like."
              />
              <span className="mt-1 block text-xs text-slate-400">
                {values.description.length}/10000 characters · Minimum 30
              </span>
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Employment type *</span>
                <select className={inputClass} value={values.employmentType}
                  onChange={(e) => update("employmentType", e.target.value)}>
                  {employmentTypes.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelClass}>Work arrangement *</span>
                <select className={inputClass} value={values.workArrangement}
                  onChange={(e) => update("workArrangement", e.target.value)}>
                  {arrangements.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelClass}>Experience level *</span>
                <select className={inputClass} value={values.experienceLevel}
                  onChange={(e) => update("experienceLevel", e.target.value)}>
                  {experienceLevels.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelClass}>Number of openings</span>
                <input className={inputClass} type="number" min="1" max="1000"
                  value={values.openings}
                  onChange={(e) => update("openings", e.target.value)} />
              </label>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1F2421]">Skills and qualifications</h2>
          <p className="mt-1 text-sm text-slate-500">
            Specify the technical skills freelancers should have.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              className={`${inputClass} mt-0 flex-1`}
              value={skillName}
              maxLength={100}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="e.g. React, Python, UI/UX design"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
            />
            <select className={`${inputClass} mt-0 sm:w-48`} value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value)}>
              <option value="">Any proficiency</option>
              {proficiencyLevels.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <button type="button" onClick={addSkill}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-slate-50">
              Add skill
            </button>
          </div>

          {skills.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span key={skill.name}
                  className="inline-flex items-center gap-2 rounded-full bg-[#EAF6E9] px-3 py-2 text-sm text-[#285B27]">
                  {skill.name}
                  {skill.requiredProficiency && (
                    <span className="text-xs text-[#14A800]">
                      · {skill.requiredProficiency.toLowerCase()}
                    </span>
                  )}
                  <button type="button" onClick={() => removeSkill(skill.name)}
                    className="font-bold text-[#108A00]" aria-label={`Remove ${skill.name}`}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Responsibilities</span>
              <textarea className={inputClass} rows={4} maxLength={10000}
                value={values.responsibilities}
                onChange={(e) => update("responsibilities", e.target.value)}
                placeholder="What will the freelancer be responsible for?" />
            </label>
            <label className="block">
              <span className={labelClass}>Qualifications</span>
              <textarea className={inputClass} rows={4} maxLength={10000}
                value={values.qualifications}
                onChange={(e) => update("qualifications", e.target.value)}
                placeholder="Any additional qualifications or experience?" />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1F2421]">Budget and location</h2>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Compensation type</span>
              <select className={inputClass} value={values.compensationType}
                onChange={(e) => update("compensationType", e.target.value)}>
                {compensationTypes.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClass}>Currency</span>
              <input className={inputClass} maxLength={3}
                value={values.currency}
                onChange={(e) => update("currency", e.target.value.toUpperCase())}
                placeholder="USD" />
            </label>

            <label className="block">
              <span className={labelClass}>Minimum budget</span>
              <input className={inputClass} type="number" min="0" step="0.01"
                value={values.minimumBudget}
                onChange={(e) => update("minimumBudget", e.target.value)}
                placeholder="0.00" />
            </label>

            <label className="block">
              <span className={labelClass}>Maximum budget</span>
              <input className={inputClass} type="number" min="0" step="0.01"
                value={values.maximumBudget}
                onChange={(e) => update("maximumBudget", e.target.value)}
                placeholder="0.00" />
            </label>

            <label className="block">
              <span className={labelClass}>Salary period</span>
              <select className={inputClass} value={values.salaryPeriod}
                onChange={(e) => update("salaryPeriod", e.target.value)}>
                <option value="">Not applicable</option>
                <option value="PROJECT">Per project</option>
                <option value="HOUR">Per hour</option>
                <option value="DAY">Per day</option>
                <option value="WEEK">Per week</option>
                <option value="MONTH">Per month</option>
                <option value="YEAR">Per year</option>
              </select>
            </label>

            <label className="block">
              <span className={labelClass}>Application deadline</span>
              <input className={inputClass} type="date"
                min={minimumDeadline}
                value={values.applicationDeadline}
                onChange={(e) => update("applicationDeadline", e.target.value)} />
            </label>

            <label className="block">
              <span className={labelClass}>City</span>
              <input className={inputClass} maxLength={100}
                value={values.city}
                onChange={(e) => update("city", e.target.value)}
                placeholder="e.g. Nairobi" />
            </label>

            <label className="block">
              <span className={labelClass}>Country code</span>
              <input className={inputClass} maxLength={2}
                value={values.countryCode}
                onChange={(e) => update("countryCode", e.target.value.toUpperCase())}
                placeholder="e.g. KE" />
            </label>

            <label className="block sm:col-span-2">
              <span className={labelClass}>Location details</span>
              <input className={inputClass} maxLength={255}
                value={values.location}
                onChange={(e) => update("location", e.target.value)}
                placeholder="Area, address or location details" />
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Remote projects do not require a physical location. Hybrid and on-site projects need a city or location before publishing.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1F2421]">Additional information</h2>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Benefits</span>
              <textarea className={inputClass} rows={4} maxLength={10000}
                value={values.benefits}
                onChange={(e) => update("benefits", e.target.value)}
                placeholder="What does this opportunity offer?" />
            </label>

            <label className="block">
              <span className={labelClass}>Application instructions</span>
              <textarea className={inputClass} rows={4} maxLength={10000}
                value={values.applicationInstructions}
                onChange={(e) => update("applicationInstructions", e.target.value)}
                placeholder="What should applicants include in their application?" />
            </label>

            <label className="block sm:col-span-2">
              <span className={labelClass}>Application method</span>
              <input className={inputClass} maxLength={100}
                value={values.applicationMethod}
                onChange={(e) => update("applicationMethod", e.target.value)}
                placeholder="e.g. Apply through Zentrix" />
            </label>
          </div>
        </section>

        <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
          <a href="/individual-client/jobs"
            className="text-center text-sm font-semibold text-slate-600 hover:text-slate-900">
            Cancel
          </a>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="submit" disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-[#1F2421] hover:bg-slate-50 disabled:opacity-50">
              {submitting ? "Saving..." : "Save as draft"}
            </button>

            <button type="button" disabled={submitting}
              onClick={() => void submit(true)}
              className="rounded-lg bg-[#1F2421] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#108A00] disabled:opacity-50">
              {submitting ? "Processing..." : "Save and publish"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
