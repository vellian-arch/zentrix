
"use client";

import { useEffect, useState, type FormEvent } from "react";

type PortfolioFile = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
};

type PortfolioItem = {
  id: string;
  title: string;
  description: string;
  role?: string | null;
  technologies?: string[];
  projectUrl?: string | null;
  githubUrl?: string | null;
  coverImageUrl?: string | null;
  coverImageFile?: PortfolioFile | null;
  media?: {
    id: string;
    sortOrder: number;
    file?: PortfolioFile | null;
  }[];
  mediaUrls?: string[];
  startedAt?: string | null;
  completedAt?: string | null;
  isPublished: boolean;
  sortOrder?: number;
};

const emptyForm = {
  title: "",
  description: "",
  role: "",
  technologies: "",
  projectUrl: "",
  githubUrl: "",
  coverImageUrl: "",
  startedAt: "",
  completedAt: "",
  isPublished: false,
};

export default function FreelancerPortfolio() {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [publicMediaUrls, setPublicMediaUrls] = useState<Record<string, string>>({});
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [coverFileId, setCoverFileId] = useState<string | null>(null);
  const [mediaFileIds, setMediaFileIds] = useState<string[]>([]);
  const [coverPreview, setCoverPreview] = useState("");
  const [mediaPreviews, setMediaPreviews] = useState<
  { url: string; fileId: string | null }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadPortfolio();
  }, []);

  async function loadPortfolio() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/freelancer/portfolio", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load portfolio.");
      }

      const portfolioItems: PortfolioItem[] = Array.isArray(result)
  ? result
  : result.items ?? [];

setItems(portfolioItems);

const fileIds = Array.from(
  new Set(
    portfolioItems.flatMap((item) => [
      ...(item.coverImageFile?.id ? [item.coverImageFile.id] : []),
      ...(item.media ?? [])
        .map((entry) => entry.file?.id)
        .filter((id): id is string => Boolean(id)),
    ]),
  ),
);

const resolvedUrls = await Promise.all(
  fileIds.map(async (fileId) => ({
    fileId,
    url: await getPublicMediaUrl(fileId),
  })),
);

setPublicMediaUrls((current) => {
  const updated = { ...current };

  for (const entry of resolvedUrls) {
    if (entry.url) {
      updated[entry.fileId] = entry.url;
    }
  }

  return updated;
});
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load portfolio."
      );
    } finally {
      setLoading(false);
    }
  }
async function getPublicMediaUrl(fileId: string): Promise<string | null> {
  try {
    const response = await fetch(
      `/api/storage/public/${encodeURIComponent(fileId)}`,
      { cache: "no-store" },
    );

    const result = await response.json();

    if (!response.ok || !result.mediaUrl) {
      return null;
    }

    return result.mediaUrl as string;
  } catch {
    return null;
  }
}
  function updateField(
    field: keyof typeof emptyForm,
    value: string | boolean
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setCoverFileId(null);
    setMediaFileIds([]);
    setCoverPreview("");
    setMediaPreviews([]);
    setError("");
    setMessage("");
  }

  function editItem(item: PortfolioItem) {
    setEditingId(item.id);
    setForm({
      title: item.title ?? "",
      description: item.description ?? "",
      role: item.role ?? "",
      technologies: item.technologies?.join(", ") ?? "",
      projectUrl: item.projectUrl ?? "",
      githubUrl: item.githubUrl ?? "",
      coverImageUrl: item.coverImageUrl ?? "",
      startedAt: item.startedAt?.slice(0, 10) ?? "",
      completedAt: item.completedAt?.slice(0, 10) ?? "",
      isPublished: item.isPublished,
    });

    setCoverFileId(item.coverImageFile?.id ?? null);
    setMediaFileIds(item.media?.map((entry) => entry.file?.id).filter(
      (id): id is string => Boolean(id)
    ) ?? []);

    setCoverPreview(item.coverImageUrl ?? "");
    setMediaPreviews([
  ...(item.media ?? [])
    .filter((entry) => Boolean(entry.file?.id))
    .map((entry) => ({
      url: publicMediaUrls[entry.file!.id] ?? "",
      fileId: entry.file!.id,
    }))
    .filter((entry) => Boolean(entry.url)),
    ...(item.mediaUrls ?? []).map((url) => ({
    url,
    fileId: null,
  })),
]);
  }

  async function uploadFile(file: File): Promise<PortfolioFile> {
    const data = new FormData();
    data.append("file", file);

    const response = await fetch("/api/storage/upload", {
      method: "POST",
      body: data,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "File upload failed.");
    }

    if (!result.file?.id) {
      throw new Error("The upload response did not contain a file ID.");
    }

    return result.file;
  }

  async function handleCoverUpload(file?: File) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const uploaded = await uploadFile(file);
      setCoverFileId(uploaded.id);
      setCoverPreview(URL.createObjectURL(file));
      setForm((current) => ({ ...current, coverImageUrl: "" }));
      setMessage("Cover image uploaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleGalleryUpload(files: FileList | null) {
    if (!files?.length) return;

    const selectedFiles = Array.from(files);

    if (mediaFileIds.length + selectedFiles.length > 20) {
      setError("You can upload a maximum of 20 gallery images.");
      return;
    }

    if (selectedFiles.some((file) => !file.type.startsWith("image/"))) {
      setError("Please select image files only.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const uploadedFiles: PortfolioFile[] = [];

      for (const file of selectedFiles) {
        uploadedFiles.push(await uploadFile(file));
      }

      setMediaFileIds((current) => [
        ...current,
        ...uploadedFiles.map((file) => file.id),
      ]);

      setMediaPreviews((current) => [
  ...current,
  ...selectedFiles.map((file, index) => ({
    url: URL.createObjectURL(file),
    fileId: uploadedFiles[index].id,
  })),
]);
      setMessage("Gallery images uploaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gallery upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function savePortfolio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const technologies = form.technologies
        .split(",")
        .map((technology) => technology.trim())
        .filter(Boolean);

      const body = {
  title: form.title.trim(),
  description: form.description.trim(),
  role: form.role.trim() || undefined,
  technologies,
  projectUrl: form.projectUrl.trim() || undefined,
  githubUrl: form.githubUrl.trim() || undefined,
  startedAt: form.startedAt || undefined,
  completedAt: form.completedAt || undefined,
  isPublished: form.isPublished,

  mediaFileIds,
  mediaUrls: mediaPreviews
    .filter((preview) => !preview.fileId)
    .map((preview) => preview.url),

  ...(editingId
    ? {
        coverImageFileId: coverFileId,
        ...(form.coverImageUrl.trim()
          ? { coverImageUrl: form.coverImageUrl.trim() }
          : {}),
      }
    : {
        ...(coverFileId
          ? { coverImageFileId: coverFileId }
          : {}),
        ...(form.coverImageUrl.trim()
          ? { coverImageUrl: form.coverImageUrl.trim() }
          : {}),
      }),
};
      const response = await fetch(
        editingId
          ? `/api/freelancer/portfolio/${editingId}`
          : "/api/freelancer/portfolio",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save portfolio item.");
      }

      setMessage(editingId ? "Project updated successfully." : "Project added successfully.");
      resetForm();
      await loadPortfolio();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save portfolio item."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(itemId: string) {
    if (!window.confirm("Are you sure you want to delete this portfolio project?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/freelancer/portfolio/${itemId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Unable to delete project.");
      }

      setItems((current) => current.filter((item) => item.id !== itemId));
      setMessage("Project deleted successfully.");

      if (editingId === itemId) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete project.");
    }
  }

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          My Portfolio
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Showcase your work, skills and completed projects to potential clients.
        </p>
      </div>

      <form
        onSubmit={savePortfolio}
        className="space-y-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-md sm:p-8"
      >
        <div>
          <h3 className="text-xl font-bold tracking-tight text-[#10243A]">
            {editingId ? "Edit project" : "Add a portfolio project"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Fields marked with * are required.
          </p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Project title *
          </label>
          <input
            required
            minLength={2}
            maxLength={180}
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#10243A] focus:bg-white focus:ring-2 focus:ring-slate-200 focus:ring-2 focus:ring-blue-100"
            placeholder="e.g. E-commerce Website"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Project description *
          </label>
          <textarea
            required
            minLength={20}
            maxLength={10000}
            rows={5}
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800] focus:ring-2 focus:ring-blue-100"
            placeholder="Describe the project, the problem it solves and what you accomplished..."
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Your role
          </label>
          <input
            maxLength={150}
            value={form.role}
            onChange={(e) => updateField("role", e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
            placeholder="e.g. Full-stack developer"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Technologies used
          </label>
          <input
            value={form.technologies}
            onChange={(e) => updateField("technologies", e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
            placeholder="React, Next.js, Node.js, PostgreSQL"
          />
          <p className="mt-1 text-xs text-slate-500">
            Separate technologies with commas.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Live project URL
            </label>
            <input
              type="url"
              maxLength={500}
              value={form.projectUrl}
              onChange={(e) => updateField("projectUrl", e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
              placeholder="https://example.com"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              GitHub repository URL
            </label>
            <input
              type="url"
              maxLength={500}
              value={form.githubUrl}
              onChange={(e) => updateField("githubUrl", e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
              placeholder="https://github.com/username/project"
            />
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Project start date
            </label>
            <input
              type="date"
              value={form.startedAt}
              onChange={(e) => updateField("startedAt", e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Completion date
            </label>
            <input
              type="date"
              value={form.completedAt}
              onChange={(e) => updateField("completedAt", e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Cover image
          </label>

          {coverPreview && (
            <img
              src={coverPreview}
              alt="Portfolio cover preview"
              className="h-48 w-full rounded-xl border border-slate-200 object-cover"
            />
          )}

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleCoverUpload(e.target.files?.[0])}
            disabled={uploading}
            className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:font-medium hover:file:bg-slate-200"
          />

          <input
            type="url"
            maxLength={500}
            value={form.coverImageUrl}
            onChange={(e) => {
              updateField("coverImageUrl", e.target.value);
              setCoverFileId(null);
              setCoverPreview(e.target.value);
            }}
            placeholder="Or enter an existing image URL"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#14A800]"
          />
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Gallery images
          </label>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {mediaPreviews.map((preview, index) => (
              <div key={`${preview}-${index}`} className="relative">
                <img
                  src={preview.url}
                  alt={`Project gallery ${index + 1}`}
                  className="h-28 w-full rounded-lg border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
  const removedPreview = mediaPreviews[index];

  setMediaPreviews((current) =>
    current.filter((_, i) => i !== index)
  );

  if (removedPreview?.fileId) {
    setMediaFileIds((current) =>
      current.filter((id) => id !== removedPreview.fileId)
    );
  }
}}
                  className="absolute right-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-red-600 shadow"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || mediaFileIds.length >= 20}
            onChange={(e) => {
              handleGalleryUpload(e.target.files);
              e.currentTarget.value = "";
            }}
            className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:font-medium hover:file:bg-slate-200"
          />
          <p className="text-xs text-slate-500">
            You can upload up to 20 gallery images.
          </p>
        </div>

        <label className="flex items-center gap-3 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.isPublished}
            onChange={(e) => updateField("isPublished", e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#14A800]"
          />
          Publish this project on my public portfolio
        </label>

        {error && (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {message && (
          <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-lg bg-[#14A800] px-6 py-3 text-sm font-semibold text-white hover:bg-[#108A00] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : editingId ? "Update project" : "Add project"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel editing
            </button>
          )}

          {uploading && (
            <span className="self-center text-sm text-slate-500">
              Uploading image...
            </span>
          )}
        </div>
      </form>

      <div className="space-y-5">
        <div>
          <h3 className="text-xl font-bold text-slate-900">
            Your projects
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Manage the projects displayed in your portfolio.
          </p>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Loading portfolio...
          </p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h4 className="font-semibold text-slate-800">
              No portfolio projects yet
            </h4>
            <p className="mt-2 text-sm text-slate-500">
              Add your first project to showcase your work.
            </p>
          </div>
        ) : (
          
<div className="grid gap-6 lg:grid-cols-2">
  {items.map((item) => (
    <article
      key={item.id}
      className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl"
    >
      {(item.coverImageFile?.id || item.coverImageUrl) && (
        <div className="relative overflow-hidden bg-slate-100">
          <img
            src={
              (item.coverImageFile?.id
                ? publicMediaUrls[item.coverImageFile.id]
                : null) || item.coverImageUrl || ""
            }
            alt={item.title}
            className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/30 to-transparent" />
        </div>
      )}

      <div className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <h4 className="text-lg font-bold tracking-tight text-slate-900">
            {item.title}
          </h4>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
              item.isPublished
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {item.isPublished ? "Published" : "Draft"}
          </span>
        </div>

        <p className="line-clamp-3 text-sm leading-7 text-slate-600">
          {item.description}
        </p>

        {item.role && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Project role
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {item.role}
            </p>
          </div>
        )}

        {item.technologies?.length ? (
          <div className="flex flex-wrap gap-2">
            {item.technologies.map((technology) => (
              <span
                key={technology}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                {technology}
              </span>
            ))}
          </div>
        ) : null}

        {((item.media?.some((entry) => entry.file?.id) ?? false) ||
          (item.mediaUrls?.length ?? 0) > 0) && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {item.media?.map((entry) => {
              const fileId = entry.file?.id;
              const imageUrl = fileId ? publicMediaUrls[fileId] : null;

              if (!imageUrl) return null;

              return (
                <img
                  key={entry.id}
                  src={imageUrl}
                  alt={`${item.title} gallery`}
                  className="h-28 w-full rounded-xl border border-slate-100 object-cover"
                />
              );
            })}

            {item.mediaUrls?.map((url, index) => (
              <img
                key={`${url}-${index}`}
                src={url}
                alt={`${item.title} gallery ${index + 1}`}
                className="h-28 w-full rounded-xl border border-slate-100 object-cover"
              />
            ))}
          </div>
        )}

        {(item.projectUrl || item.githubUrl) && (
          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
            {item.projectUrl && (
              <a
                href={item.projectUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-lg bg-[#10243A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B3857]"
              >
                Live project ↗
              </a>
            )}

            {item.githubUrl && (
              <a
                href={item.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                GitHub ↗
              </a>
            )}
          </div>
        )}

        <div className="flex gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => editItem(item)}
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-500 hover:bg-slate-50"
          >
            Edit project
          </button>

          <button
            type="button"
            onClick={() => deleteItem(item.id)}
            className="rounded-lg border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>
    </article>
  ))}
</div>
        )}
      </div>
    </section>
  );
}
