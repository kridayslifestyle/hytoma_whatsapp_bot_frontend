import { useEffect, useState } from "react";
import { apiRequest } from "./api";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-3";

const btn =
  "rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50";

const blank = {
  campaign_id: "",
  keyword: "",
  reply: "",
  handoff: false,
  salesperson_id: "",
  contact_tag: "",
  media_asset_id: null,
  media_filename: "",
  media_mime: "",
};

export default function ResponseAutomation() {
  const [data, setData] = useState(null);
  const [people, setPeople] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");

  function update(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  async function refresh() {
    setData(await apiRequest("/admin/response-automations"));
  }

  useEffect(() => {
    refresh().catch((e) => setError(e.message));

    apiRequest("/admin/salespeople")
      .then((r) => setPeople(r.salespeople))
      .catch((e) => setError(e.message));
  }, []);

  async function uploadMedia(file) {
    if (!file || busy) return;

    setError("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "video/mp4",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, MP4 or PDF file.");
      return;
    }

    const maxMB =
      file.type === "application/pdf" || file.type === "video/mp4" ? 20 : 4;

    const maxBytes = maxMB * 1024 * 1024;

    if (!file.size || file.size > maxBytes) {
      setError(`Attachment must be ${maxMB} MB or smaller.`);
      return;
    }

    setBusy(true);

    try {
      const body = new FormData();
      body.append("file", file);

      const asset = await apiRequest("/admin/response-automations/media", {
        method: "POST",
        body,
      });

      setForm((p) => ({
        ...p,
        media_asset_id: asset.id,
        media_filename: asset.filename,
        media_mime: asset.mime,
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await apiRequest(
        "/admin/response-automations" + (editing ? "/" + editing : ""),
        {
          method: editing ? "PUT" : "POST",

          body: JSON.stringify({
            ...form,

            campaign_id: Number(form.campaign_id),

            salesperson_id:
              form.handoff && form.salesperson_id
                ? Number(form.salesperson_id)
                : null,
          }),
        },
      );

      setFilter(form.campaign_id);

      setForm({
        ...blank,
        campaign_id: form.campaign_id,
      });

      setEditing(null);

      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(r) {
    setBusy(true);
    setError("");

    try {
      await apiRequest("/admin/response-automations/" + r.id, {
        method: "PATCH",

        body: JSON.stringify({
          active: !r.active,
        }),
      });

      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function edit(r) {
    setEditing(r.id);

    setForm({
      campaign_id: String(r.campaign_id),
      keyword: r.keyword,
      reply: r.reply,
      handoff: r.handoff,
      salesperson_id: r.salesperson_id ? String(r.salesperson_id) : "",
      contact_tag: r.contact_tag || "",
      media_asset_id: r.media_asset_id || null,
      media_filename: r.media_filename || "",
      media_mime: r.media_mime || "",
    });
  }

  const selectedCampaign = (data?.campaigns || []).find(
    (campaign) => String(campaign.id) === String(form.campaign_id),
  );

  const quickReplies = selectedCampaign?.quick_replies || [];

  const groups = [
    ...new Map(
      (data?.rules || []).map((r) => [String(r.campaign_id), r.campaign_name]),
    ).entries(),
  ];

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      {/* HEADER */}

      <header>
        <h2 className="text-xl font-semibold text-slate-900">
          Customer Response Workflow Builder
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Create campaign-specific keyword branches, automatic responses,
          contact tags and sales actions.
        </p>
      </header>

      {/* SENDING MODE */}

      <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        {data?.enabled
          ? "Pilot enabled — internal test numbers only."
          : "Automatic sending disabled."}
      </div>

      {/* ERROR */}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      {/* CREATE OR EDIT RULE */}

      <form
        onSubmit={save}
        className="space-y-4 rounded-xl border border-slate-200 p-5"
      >
        <h3 className="text-lg font-semibold">
          {editing ? "Edit Disabled Branch" : "Create Keyword Branch"}
        </h3>

        <fieldset disabled={busy} className="space-y-4">
          {/* CAMPAIGN */}

          <label className="block">
            <span className="mb-2 block font-medium">Source Campaign</span>

            <select
              className={field}
              required
              disabled={!!editing}
              value={form.campaign_id}
              onChange={(e) => update("campaign_id", e.target.value)}
            >
              <option value="">Select completed campaign</option>

              {editing &&
                !data?.campaigns.some(
                  (c) => String(c.id) === form.campaign_id,
                ) && (
                  <option value={form.campaign_id}>
                    Campaign #{form.campaign_id}
                  </option>
                )}

              {(data?.campaigns || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {/* KEYWORD */}

          <label className="block">
            <span className="mb-2 block font-medium">Trigger Keyword</span>

            <input
              className={field}
              required
              maxLength={80}
              disabled={!!editing}
              placeholder="INTERESTED"
              value={form.keyword}
              onChange={(e) => update("keyword", e.target.value)}
            />

            <p className="mt-1 text-xs text-slate-500">
              Exact keyword or quick reply button. Matching is case-insensitive.
            </p>
          </label>

          {quickReplies.length > 0 && (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div>
                <p className="text-sm font-semibold text-blue-800">
                  AVAILABLE QUICK REPLY BUTTONS
                </p>

                <p className="mt-1 text-xs text-slate-600">
                  Select a button to automatically configure your trigger
                  keyword.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {quickReplies.map((label, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={busy || !!editing}
                    onClick={() => update("keyword", label)}
                    className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                      form.keyword.toLowerCase() === label.toLowerCase()
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-blue-200 bg-white text-blue-700 hover:bg-blue-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-500">
                The workflow will respond when the customer taps this button or
                types the same keyword.
              </p>
            </div>
          )}

          <div className="mb-4">
            <label className="mb-2 block font-medium text-slate-800">
              Use Existing Attachment
            </label>

            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3"
              disabled={busy}
              value={String(form.media_asset_id || "")}
              onChange={(e) => {
                const asset = (data?.media_assets || []).find(
                  (a) => String(a.id) === e.target.value,
                );

                setForm((prev) => ({
                  ...prev,
                  media_asset_id: asset?.id ?? null,
                  media_filename: asset?.filename ?? "",
                  media_mime: asset?.mime ?? "",
                }));

                setError("");
              }}
            >
              <option value="">Select previously uploaded attachment</option>

              {form.media_asset_id &&
                !(data?.media_assets || []).some(
                  (a) => String(a.id) === String(form.media_asset_id),
                ) && (
                  <option value={form.media_asset_id}>
                    {form.media_filename}
                  </option>
                )}

              {(data?.media_assets || []).map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.filename} — {asset.mime} (#{asset.id})
                </option>
              ))}
            </select>

            <p className="mt-2 text-xs text-slate-500">
              Select a previously uploaded file without uploading it again.
            </p>
          </div>

          {/* MESSAGE ACTION */}

          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
            <span className="text-xs font-semibold text-blue-700">
              ACTION 01 — SEND MESSAGE
            </span>

            <label className="block font-medium">Attachment (Optional)</label>

            <input
              type="file"
              accept="image/jpeg,image/png,video/mp4,application/pdf"
              disabled={busy}
              className="w-full rounded-lg border border-slate-300 bg-white p-3"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                uploadMedia(file);
              }}
            />

            <div className="space-y-1 text-xs text-slate-500">
              <p>Supported formats: JPG, PNG, MP4 and PDF.</p>
              <p>PDF Catalogue: Maximum 20 MB.</p>
              <p>MP4 Video: Maximum 20 MB.</p>
              <p>JPG and PNG Images: Maximum 4 MB.</p>
              <p className="text-blue-600">
                Videos above 16 MB are automatically compressed.
              </p>
            </div>

            {form.media_asset_id && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-semibold text-emerald-700">
                  ATTACHMENT READY
                </p>

                <p className="mt-2 break-all text-sm font-medium">
                  {form.media_filename}
                </p>

                <button
                  type="button"
                  disabled={busy}
                  className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-red-600"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      media_asset_id: null,
                      media_filename: "",
                      media_mime: "",
                    }))
                  }
                >
                  Remove Attachment
                </button>
              </div>
            )}

            <label className="block font-medium">
              {form.media_asset_id
                ? "Media Caption (Optional)"
                : "Automatic Reply Message"}
            </label>

            <textarea
              className="w-full rounded-lg border border-slate-300 bg-white p-4"
              rows={5}
              maxLength={1000}
              required={!form.media_asset_id}
              value={form.reply}
              placeholder={
                form.media_asset_id
                  ? "Enter an optional caption..."
                  : "Thank you for your interest..."
              }
              onChange={(e) => update("reply", e.target.value)}
            />
          </div>

          {/* CONTACT TAG ACTION */}

          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <span className="text-xs font-semibold text-amber-700">
              ACTION 02 — CONTACT TAGGING
            </span>

            <label className="mt-3 block">
              <span className="mb-2 block font-medium">
                Add Contact Tag (Optional)
              </span>

              <input
                className={field}
                maxLength={80}
                placeholder="interested_partner"
                value={form.contact_tag}
                onChange={(e) => update("contact_tag", e.target.value)}
              />
            </label>

            <p className="mt-2 text-xs text-slate-500">
              Automatically add this tag after the reply is accepted. Existing
              tags will be preserved.
            </p>
          </div>

          {/* SALES HANDOFF */}

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <span className="text-xs font-semibold text-emerald-700">
              ACTION 03 — SALES HANDOFF
            </span>

            <label className="mt-3 flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-600"
                checked={form.handoff}
                onChange={(e) => update("handoff", e.target.checked)}
              />
              Create or flag lead for sales follow-up
            </label>

            {form.handoff && (
              <div className="mt-4">
                <p className="mb-2 font-medium">Assign Salesperson</p>

                <select
                  className={field}
                  value={form.salesperson_id}
                  onChange={(e) => update("salesperson_id", e.target.value)}
                >
                  <option value="">Leave unassigned</option>

                  {people
                    .filter(
                      (p) =>
                        p.is_active || String(p.id) === form.salesperson_id,
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id} disabled={!p.is_active}>
                        {p.name}
                        {p.is_active ? "" : " (inactive)"}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* FORM BUTTONS */}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={!data || busy}
              className={
                btn + " bg-emerald-700 text-white hover:bg-emerald-800"
              }
            >
              {busy
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Create Keyword Branch"}
            </button>

            {editing && (
              <button
                type="button"
                className={btn}
                onClick={() => {
                  setEditing(null);
                  setForm(blank);
                }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </fieldset>
      </form>

      {/* VISUAL WORKFLOW HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Visual Response Workflows</h3>

        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={() => refresh().catch((e) => setError(e.message))}
        >
          Refresh
        </button>
      </div>

      {/* CAMPAIGN FILTER */}

      <select
        className={field}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">All Campaigns</option>

        {groups.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>

      {/* VISUAL CAMPAIGN WORKFLOWS */}

      {groups
        .filter(([id]) => !filter || filter === id)
        .map(([id, name]) => (
          <div
            key={id}
            className="rounded-xl border border-slate-200 bg-slate-50 p-5"
          >
            {/* CAMPAIGN TRIGGER NODE */}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <p className="text-xs font-semibold text-emerald-700">
                TRIGGER — CAMPAIGN REPLY
              </p>

              <p className="mt-2 text-lg font-semibold">{name}</p>

              <p className="mt-1 text-xs text-slate-500">
                Customer responds to campaign
              </p>
            </div>

            {/* FLOW CONNECTOR */}

            <div className="py-4 text-center">
              <p className="text-xl text-slate-400">↓</p>

              <p className="text-xs font-medium text-slate-500">
                MATCH CUSTOMER KEYWORD
              </p>
            </div>

            {/* KEYWORD BRANCHES */}

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.rules
                .filter((r) => String(r.campaign_id) === id)
                .map((r) => (
                  <article
                    key={r.id}
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    {/* BRANCH HEADER */}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                        {r.keyword.toUpperCase()}
                      </span>

                      <span
                        className={
                          "rounded-full px-3 py-1 text-xs font-semibold " +
                          (r.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500")
                        }
                      >
                        {r.active ? "Active" : "Disabled"}
                      </span>
                    </div>

                    {/* MESSAGE NODE */}

                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                      <p className="mb-2 text-xs font-semibold text-blue-700">
                        {r.media_asset_id
                          ? r.media_mime === "application/pdf"
                            ? "SEND PDF DOCUMENT"
                            : r.media_mime === "video/mp4"
                              ? "SEND VIDEO"
                              : "SEND IMAGE"
                          : "SEND TEXT MESSAGE"}
                      </p>

                      {r.media_asset_id && (
                        <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3">
                          <p className="text-xs font-semibold text-slate-500">
                            ATTACHMENT
                          </p>

                          <p className="mt-1 break-all text-sm font-medium text-slate-800">
                            {r.media_filename}
                          </p>
                        </div>
                      )}

                      <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
                        {r.reply}
                      </p>
                    </div>

                    {/* TAG NODE */}

                    {r.contact_tag && (
                      <>
                        <p className="text-center text-slate-400">↓</p>

                        <div className="rounded-lg border border-amber-100 bg-amber-50 p-3">
                          <p className="text-xs font-semibold text-amber-700">
                            ADD CONTACT TAG
                          </p>

                          <p className="mt-1 break-words text-sm font-medium">
                            {r.contact_tag}
                          </p>
                        </div>
                      </>
                    )}

                    {/* LEAD NODE */}

                    {r.handoff && (
                      <>
                        <p className="text-center text-slate-400">↓</p>

                        <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                          <p className="text-xs font-semibold text-emerald-700">
                            CREATE OR FLAG LEAD
                          </p>

                          <p className="mt-2 text-sm">Salesperson:</p>

                          <p className="font-semibold">
                            {people.find((p) => p.id === r.salesperson_id)
                              ?.name || "Unassigned"}
                          </p>
                        </div>
                      </>
                    )}

                    {/* RESPONSE COUNTER */}

                    <div className="rounded-lg bg-slate-100 p-3">
                      <p className="text-xs text-slate-500">
                        Accepted Responses
                      </p>

                      <p className="mt-1 text-xl font-bold text-emerald-700">
                        {r.accepted}
                      </p>
                    </div>

                    {/* RULE CONTROLS */}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy || editing === r.id}
                        className={
                          btn +
                          (r.active
                            ? " border-red-200 text-red-700"
                            : " border-emerald-200 text-emerald-700")
                        }
                        onClick={() => toggle(r)}
                      >
                        {r.active ? "Disable" : "Enable"}
                      </button>

                      <button
                        type="button"
                        disabled={busy || r.active || !!editing}
                        className={btn + " border-blue-200 text-blue-700"}
                        onClick={() => edit(r)}
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                ))}
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Unmatched replies go to Marketing Inbox. STOP commands take
              priority. Duplicate response protection remains active.
            </p>
          </div>
        ))}
    </section>
  );
}
