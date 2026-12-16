/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */

"use client";

import { useCallback, useEffect, useState } from "react";

type DeliveryFile = {
  id: string;
  originalName?: string;
  file?: {
    id?: string;
    originalName?: string;
    mimeType?: string;
    sizeBytes?: number;
  };
};

type Submission = {
  id: string;
  version: number;
  message: string;
  status: string;
  submittedAt?: string;
  createdAt?: string;
  reviewNotes?: string | null;
  files?: DeliveryFile[];
  submittedBy?: {
    firstName?: string;
    lastName?: string;
  };
  reviewedBy?: {
    firstName?: string;
    lastName?: string;
  };
};

type Delivery = {
  id: string;
  status: string;
  agreedDeadline: string | null;
  companyDeadlineConfirmedAt?: string | null;
  freelancerDeadlineConfirmedAt?: string | null;
  deadlineRevisions?: Array<{
    proposedDeadline: string;
    proposedById: string;
    companyConfirmedAt: string | null;
    freelancerConfirmedAt: string | null;
  }>;
  lastSubmittedAt?: string | null;
  submissions: Submission[];
};

type Props = {
  agreementId: string;
  initialDeadline: string | null;
  initialStatus: string;
  agreementStatus: string;
  companyConfirmedAt: string | null;
  freelancerConfirmedAt: string | null;
  onAgreementUpdated: () => void;
};

function formatDate(value?: string | null) {
  if (!value) return "Not set";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return "Not set";

  return parsed.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function label(value: string) {
  return value.replaceAll("_", " ").toLowerCase()
    .replace(/\b\w/g, character => character.toUpperCase());
}

export default function ProjectDeliveryPanel({
  agreementId,
  initialDeadline,
  initialStatus,
  agreementStatus,
  companyConfirmedAt,
  freelancerConfirmedAt,
  onAgreementUpdated,
}: Props) {
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [deadline, setDeadline] = useState(
    initialDeadline ? initialDeadline.slice(0, 10) : ""
  );
  const [message, setMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [savingDeadline, setSavingDeadline] = useState(false);
  const [confirmingAgreement, setConfirmingAgreement] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const endpoint =
    `/api/payments/agreements/${agreementId}/delivery`;

  const loadDelivery = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load delivery information."
        );
      }

      const record = result.delivery || result.data || result;

      setDelivery(record);
      setDeadline(
        record.agreedDeadline
          ? String(record.agreedDeadline).slice(0, 10)
          : ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load delivery information."
      );
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadDelivery();
  }, [loadDelivery]);

  async function saveDeadline() {
    if (!deadline) {
      setError("Select a project deadline first.");
      return;
    }

    setSavingDeadline(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${endpoint}/deadline`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agreedDeadline: new Date(
            `${deadline}T23:59:59.000Z`
          ).toISOString(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to update the deadline."
        );
      }

      setNotice(
        "Deadline proposal submitted. The client may need to confirm it."
      );

      await loadDelivery();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update deadline."
      );
    } finally {
      setSavingDeadline(false);
    }
  }

  async function confirmProposedDeadline(proposedDeadline: string) {
    setSavingDeadline(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${endpoint}/deadline`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agreedDeadline: new Date(proposedDeadline).toISOString() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to confirm the proposed deadline.");
      setNotice("Deadline confirmed. The agreement can be confirmed once both sides have accepted the deadline.");
      await loadDelivery();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm the proposed deadline.");
    } finally {
      setSavingDeadline(false);
    }
  }

  async function confirmAgreement() {
    setConfirmingAgreement(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/payments/agreements/${encodeURIComponent(agreementId)}/confirm`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to confirm the payment agreement.");
      setNotice("Payment agreement confirmed.");
      onAgreementUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm the payment agreement.");
    } finally {
      setConfirmingAgreement(false);
    }
  }

  function handleFileSelection(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files || []);

    if (files.length + uploadedFiles.length > 10) {
      setError("You can attach a maximum of 10 files.");
      event.target.value = "";
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        setError(
          `${file.name} has an unsupported file type. Use PDF, JPEG, PNG or WEBP.`
        );
        event.target.value = "";
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} exceeds the 10 MB file limit.`);
        event.target.value = "";
        return;
      }
    }

    setError("");
    setSelectedFiles(previous => [...previous, ...files]);
    event.target.value = "";
  }

  function removeSelectedFile(index: number) {
    setSelectedFiles(previous =>
      previous.filter((_, fileIndex) => fileIndex !== index)
    );
  }

  async function uploadAttachments() {
    if (selectedFiles.length === 0) return;

    setUploading(true);
    setError("");
    setNotice("");

    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("purpose", "PROJECT_ATTACHMENT");

        const response = await fetch("/api/storage/upload", {
          method: "POST",
          body: formData,
        });

        const result = await response.json();

        if (!response.ok || !result.file?.id) {
          throw new Error(
            result.message || `Unable to upload ${file.name}.`
          );
        }

        setUploadedFiles(previous => [
          ...previous,
          {
            id: result.file.id,
            name: result.file.originalName || file.name,
          },
        ]);
      }
      setSelectedFiles([]);
      setNotice("Attachments uploaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Attachment upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  async function submitWork() {
    if (!message.trim()) {
      setError("Describe the work you are submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${endpoint}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          fileIds: uploadedFiles.map(file => file.id),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to submit your work."
        );
      }

      setMessage("");
      setUploadedFiles([]);
      setSelectedFiles([]);
      setNotice("Your work has been submitted successfully.");

      await loadDelivery();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit your work."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const currentStatus = delivery?.status || initialStatus;

  const canSubmit =
    currentStatus === "IN_PROGRESS" ||
    currentStatus === "REVISION_REQUESTED";

  const canManageDeadline =
    currentStatus === "WAITING_FOR_CONFIRMATION" ||
    currentStatus === "IN_PROGRESS" ||
    currentStatus === "REVISION_REQUESTED";

  return (
    <section className="mt-6 border-t border-[#E8EDF3] pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#1F2421]">
            Project delivery
          </h3>
          <p className="mt-1 text-sm text-[#68736C]">
            Manage your deadline, submit completed work and track client reviews.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDelivery()}
          disabled={loading}
          className="rounded-lg border border-[#CFDCD5] px-3 py-2 text-xs font-semibold text-[#29466F] disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {loading ? (
        <p className="mt-5 text-sm text-[#68736C]">
          Loading delivery information...
        </p>
      ) : !delivery ? (
        <p className="mt-5 text-sm text-[#68736C]">
          Delivery information is currently unavailable.
        </p>
      ) : (
        <>
          {(() => {
            const pendingRevision = (delivery.deadlineRevisions || []).find(revision => !revision.companyConfirmedAt || !revision.freelancerConfirmedAt);
            const awaitingFreelancer = pendingRevision && !pendingRevision.freelancerConfirmedAt;
            const deadlineConfirmed = Boolean(delivery.agreedDeadline && delivery.companyDeadlineConfirmedAt && delivery.freelancerDeadlineConfirmedAt);
            return (
              <>
                {pendingRevision && (
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-semibold text-amber-900">Deadline confirmation required</p>
                    <p className="mt-1 text-sm text-amber-800">Proposed deadline: {formatDate(pendingRevision.proposedDeadline)}</p>
                    {awaitingFreelancer ? (
                      <button type="button" onClick={() => void confirmProposedDeadline(pendingRevision.proposedDeadline)} disabled={savingDeadline} className="mt-3 rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                        {savingDeadline ? "Confirming…" : "Confirm proposed deadline"}
                      </button>
                    ) : <p className="mt-2 text-xs text-amber-800">Your confirmation is recorded. Waiting for the client.</p>}
                  </div>
                )}
                {agreementStatus === "DRAFT" && (
                  <div className="mt-5 rounded-xl border border-[#DCE4EF] p-4">
                    <p className="text-sm font-semibold text-[#1F2421]">Confirm payment agreement</p>
                    <p className="mt-1 text-xs text-[#68736C]">ZENTRIX commission: 40%. Your gross share: 60%. Payment timing is a separate 40% kickoff installment and 60% after approved completion.</p>
                    {!deadlineConfirmed ? (
                      <p className="mt-3 text-sm text-amber-700">Confirm the project deadline first. Both parties must accept it before the agreement can be activated.</p>
                    ) : freelancerConfirmedAt ? (
                      <p className="mt-3 text-sm text-emerald-700">You confirmed. Waiting for the client to confirm the agreement.</p>
                    ) : (
                      <button type="button" onClick={() => void confirmAgreement()} disabled={confirmingAgreement} className="mt-3 rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                        {confirmingAgreement ? "Confirming…" : "Confirm payment agreement"}
                      </button>
                    )}
                    {companyConfirmedAt && freelancerConfirmedAt && <p className="mt-3 text-sm text-emerald-700">Both parties have confirmed.</p>}
                  </div>
                )}
              </>
            );
          })()}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F7F8F7] p-4">
              <p className="text-xs text-[#68736C]">Delivery status</p>
              <p className="mt-1 font-semibold text-[#1F2421]">
                {label(delivery.status)}
              </p>
            </div>

            <div className="rounded-xl bg-[#F7F8F7] p-4">
              <p className="text-xs text-[#68736C]">Agreed deadline</p>
              <p className="mt-1 font-semibold text-[#1F2421]">
                {formatDate(delivery.agreedDeadline)}
              </p>
            </div>
          </div>

          {canManageDeadline && (
          <div className="mt-5 rounded-xl border border-[#E1E7EF] p-4">
            <h4 className="font-semibold text-[#1F2421]">
              Propose or update deadline
            </h4>

            <p className="mt-1 text-xs leading-5 text-[#68736C]">
              A deadline change may require confirmation from the client.
            </p>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                type="date"
                value={deadline}
                onChange={event => setDeadline(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[#CFDCD5] px-3 py-2.5 text-sm"
              />

              <button
                type="button"
                onClick={() => void saveDeadline()}
                disabled={savingDeadline || !deadline}
                className="rounded-lg bg-[#1F2421] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {savingDeadline ? "Saving..." : "Save deadline"}
              </button>
            </div>
          </div>
          )}

          {canSubmit && (
            <div className="mt-5 rounded-xl border border-[#E1E7EF] p-4">
              <h4 className="font-semibold text-[#1F2421]">
                Submit project work
              </h4>

              <p className="mt-1 text-xs leading-5 text-[#68736C]">
                Describe what you have completed. You can attach up to 10 files,
                each no larger than 10 MB.
              </p>

              <textarea
                value={message}
                onChange={event => setMessage(event.target.value)}
                rows={5}
                maxLength={5000}
                placeholder="Describe the completed work, deliverables and any important instructions for the client..."
                className="mt-4 w-full rounded-lg border border-[#CFDCD5] px-3 py-3 text-sm outline-none focus:border-[#14A800]"
              />

              <div className="mt-3">
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileSelection}
                  className="block w-full text-sm text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EEF3F9] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-[#29466F]"
                />
              </div>

              {selectedFiles.length > 0 && (
                <div className="mt-3 space-y-2">
                  {selectedFiles.map((file, index) => (
                    <div
                      key={`${file.name}-${index}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-[#F7F8F7] px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-xs text-[#475569]">
                        {file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(index)}
                        className="shrink-0 text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {selectedFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => void uploadAttachments()}
                  disabled={uploading}
                  className="mt-3 rounded-lg border border-[#CFDCD5] px-4 py-2 text-xs font-semibold text-[#29466F] disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Upload attachments"}
                </button>
              )}

              {uploadedFiles.length > 0 && (
                <div className="mt-4 rounded-lg bg-emerald-50 p-3">
                  <p className="text-xs font-semibold text-emerald-800">
                    Uploaded attachments
                  </p>
                  {uploadedFiles.map(file => (
                    <div
                      key={file.id}
                      className="mt-2 flex items-center justify-between gap-3 text-xs text-emerald-800"
                    >
                      <span className="min-w-0 truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedFiles(previous =>
                            previous.filter(item => item.id !== file.id)
                          )
                        }
                        className="shrink-0 font-semibold underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => void submitWork()}
                disabled={
                  submitting ||
                  uploading ||
                  !message.trim() ||
                  selectedFiles.length > 0
                }
                className="mt-5 w-full rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white hover:bg-[#203B68] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {submitting ? "Submitting..." : "Submit work to client"}
              </button>
            </div>
          )}

          {!canSubmit && (
            <div className="mt-5 rounded-xl bg-[#F7F8F7] p-4 text-sm text-[#475569]">
              {currentStatus === "SUBMITTED"
                ? "Your work is awaiting client review."
                : currentStatus === "COMPLETED" || currentStatus === "APPROVED"
                  ? "This delivery has been approved. The submission form is closed."
                  : "Work submission is unavailable while the delivery is in its current status."}
            </div>
          )}

          <div className="mt-6">
            <h4 className="font-semibold text-[#1F2421]">
              Submission history
            </h4>

            {!delivery.submissions?.length ? (
              <p className="mt-3 text-sm text-[#68736C]">
                No submissions have been made yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {delivery.submissions.map(submission => (
                  <article
                    key={submission.id}
                    className="rounded-xl border border-[#E1E7EF] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#1F2421]">
                        Submission v{submission.version}
                      </p>
                      <span className="rounded-full bg-[#EEF3F9] px-3 py-1 text-xs font-semibold text-[#29466F]">
                        {label(submission.status)}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#475569]">
                      {submission.message}
                    </p>

                    <p className="mt-3 text-xs text-[#68736C]">
                      Submitted: {formatDate(
                        submission.submittedAt || submission.createdAt
                      )}
                    </p>

                    {submission.files?.length ? (
                      <div className="mt-3">
                        <p className="text-xs font-semibold text-[#475569]">
                          Attachments
                        </p>
                        {submission.files.map((attachment, index) => (
                          <p
                            key={attachment.id || attachment.file?.id || index}
                            className="mt-1 break-all text-xs text-[#68736C]"
                          >
                            {attachment.file?.originalName ||
                              attachment.originalName ||
                              "Attached file"}
                          </p>
                        ))}
                      </div>
                    ) : null}

                    {submission.reviewNotes && (
                      <div className="mt-3 rounded-lg bg-amber-50 p-3">
                        <p className="text-xs font-semibold text-amber-800">
                          Client feedback
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-amber-900">
                          {submission.reviewNotes}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

