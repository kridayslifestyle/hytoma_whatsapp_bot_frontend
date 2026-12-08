import { useEffect, useState } from "react";

import {
  FileText,
  Video,
  Image as ImageIcon,
  MessageSquare,
  Tag,
} from "lucide-react";

import { apiRequest } from "../api";

const tagStatusLabels = {
  applied: "Contact tag applied",
  already_present: "Contact already has this tag",
  not_configured: "No contact tag configured",
  contact_blocked: "Contact cannot be tagged",
  tag_limit_reached: "Contact tag limit reached",
  invalid_tag: "Invalid contact tag",
  pending: "Tagging pending review",
  failed: "Tagging failed — review required",
};

function getIcon(type) {
  switch (type) {
    case "document":
      return FileText;

    case "video":
      return Video;

    case "image":
      return ImageIcon;

    default:
      return MessageSquare;
  }
}

function statusColor(status) {
  switch (status) {
    case "accepted":
      return "bg-emerald-100 text-emerald-700";

    case "failed":
      return "bg-red-100 text-red-700";

    case "unknown":
      return "bg-amber-100 text-amber-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function GlobalResponseHistory({ contact }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let active = true;

    setData(null);
    setError("");

    apiRequest(
      `/admin/contacts/${contact.id}/global-response-history` +
        `?offset=${page * 50}&limit=50`
    )
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      });

    return () => {
      active = false;
    };
  }, [contact.id, page]);

  if (error) {
    return (
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {error}
      </p>
    );
  }

  if (!data) {
    return (
      <p className="p-4 text-sm text-slate-500">
        Loading automatic response history...
      </p>
    );
  }

  const responses = data.responses || [];

  return (
    <div className="space-y-4">

      <p className="text-sm text-slate-500">
        Automatic replies triggered by customer enquiries.
        Salesperson assignment remains manual.
      </p>

      {!responses.length && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <MessageSquare
            size={30}
            className="mx-auto mb-3 text-slate-400"
          />

          <p className="text-sm text-slate-500">
            No automatic response history.
          </p>
        </div>
      )}

      {responses.map((response) => {
        const Icon = getIcon(response.response_type);

        const tagApplied = [
          "applied",
          "already_present",
        ].includes(response.tag_status);

        return (
          <div
            key={response.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          >

            <div className="flex flex-wrap items-center justify-between gap-2">

              <p className="text-xs text-slate-500">
                {new Date(
                  response.created_at
                ).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}
              </p>

              <span
                className={
                  "rounded-full px-3 py-1 text-xs font-semibold capitalize " +
                  statusColor(response.state)
                }
              >
                {response.state}
              </span>

            </div>

            <div className="rounded-lg bg-slate-50 p-3">

              <p className="mb-1 text-xs font-medium text-slate-500">
                CUSTOMER MESSAGE
              </p>

              <p className="whitespace-pre-wrap break-words text-sm font-medium text-slate-800">
                {response.customer_message || "—"}
              </p>

            </div>

            <div className="flex items-start gap-3 rounded-lg bg-blue-50 p-3">

              <Icon
                size={24}
                className="shrink-0 text-blue-700"
              />

              <div className="min-w-0">

                <p className="text-sm font-semibold text-slate-800">
                  {response.rule_name ||
                    `Response rule #${response.rule_id}`}
                </p>

                <p className="mt-1 text-xs capitalize text-slate-500">
                  {response.response_type ||
                    "Historical response"}
                </p>

                {response.media_filename && (
                  <p className="mt-1 break-all text-xs text-blue-700">
                    {response.media_filename}
                  </p>
                )}

              </div>

            </div>

            {response.contact_tag && (
              <div
                className={
                  "rounded-lg p-3 " +
                  (tagApplied
                    ? "bg-emerald-50"
                    : "bg-amber-50")
                }
              >

                <div className="flex flex-wrap items-center gap-2">

                  <Tag size={15} />

                  <span className="break-all text-xs font-semibold">
                    {response.contact_tag}
                  </span>

                </div>

                <p className="mt-1 text-xs text-slate-600">
                  {tagStatusLabels[response.tag_status] ||
                    "Tag execution not recorded"}
                </p>

              </div>
            )}

            {!response.contact_tag &&
              response.tag_status && (
                <p className="text-xs text-slate-500">
                  {tagStatusLabels[response.tag_status] ||
                    response.tag_status}
                </p>
              )}

            {response.error_summary && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                {response.error_summary}
              </p>
            )}

          </div>
        );
      })}

      <div className="flex items-center justify-end gap-3">

        <button
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={page === 0}
          onClick={() =>
            setPage((previous) => previous - 1)
          }
        >
          Previous
        </button>

        <span className="text-sm">
          Page {page + 1}
        </span>

        <button
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={!data.has_more}
          onClick={() =>
            setPage((previous) => previous + 1)
          }
        >
          Next
        </button>

      </div>

    </div>
  );
}