import { useEffect, useState } from "react";

import {
  Bot,
  Plus,
  RefreshCw,
  FileText,
  Video,
  Image as ImageIcon,
  MessageSquare,
  ArrowDown,
  Tag,
  Pencil,
  PlayCircle,
  PauseCircle,
  CheckCircle,
  AlertCircle,
  Search,
  X,
} from "lucide-react";

import { apiRequest } from "./api";

import GlobalResponseAnalytics from "./GlobalResponseAnalytics";
import GlobalResponseControls from "./GlobalResponseControls";

const API = "/admin/global-response-automations";

const inputClass =
  "w-full rounded-lg border border-slate-300 " +
  "bg-white px-3 py-2.5 text-sm outline-none " +
  "focus:border-emerald-600 focus:ring-2 " +
  "focus:ring-emerald-100";

const buttonClass =
  "inline-flex items-center justify-center gap-2 " +
  "rounded-lg border border-slate-300 bg-white " +
  "px-4 py-2.5 text-sm font-medium " +
  "hover:bg-slate-50 disabled:opacity-50";

const primaryClass =
  "inline-flex items-center justify-center gap-2 " +
  "rounded-lg bg-emerald-700 px-4 py-2.5 " +
  "text-sm font-semibold text-white " +
  "hover:bg-emerald-800 disabled:opacity-50";

const CATEGORIES = [
  ["general", "General / Full Home Automation"],
  ["door_lock", "Smart Door Locks"],
  ["switchboard", "Smart Switchboards"],
  ["curtain", "Curtain Automation"],
  ["gate", "Gate Automation"],
  ["pergola", "Pergola / Sunroom"],
  ["sensor", "Smart Sensors"],
  ["video_doorbell", "Video Door Bells"],
  ["fallback", "Fallback / General Customer Enquiries"],
];

const RESPONSE_TYPES = [
  ["text", "Text Message"],
  ["document", "PDF Document"],
  ["video", "Video"],
  ["image", "Image"],
];

const MIME_TYPES = {
  document: ["application/pdf"],
  video: ["video/mp4"],
  image: ["image/jpeg", "image/png"],
};

const EMPTY_FORM = {
  name: "",
  product_category: "general",
  response_type: "document",
  match_type: "smart",
  keywords: "",
  reply: "",
  media_asset_id: "",
  contact_tag: "",
  priority: 100,
  default_product_response: false,
  handoff: false,
  salesperson_id: null,
};

function responseIcon(type) {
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

function categoryLabel(value) {
  return CATEGORIES.find(([key]) => key === value)?.[1] || value;
}

function typeLabel(value) {
  return RESPONSE_TYPES.find(([key]) => key === value)?.[1] || value;
}

function Field({ label, children, hint }) {
  return (
    <div>
      <div className="mb-2 text-sm font-medium text-slate-700">{label}</div>

      {children}

      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function GlobalResponseAutomation() {
  const [data, setData] = useState({
    enabled: false,
    rules: [],
    media_assets: [],
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [showAnalytics, setShowAnalytics] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [testMessage, setTestMessage] = useState("");
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  async function loadData() {
    setLoading(true);

    try {
      const result = await apiRequest(API);

      setData({
        enabled: Boolean(result.enabled),
        rules: result.rules || [],
        media_assets: result.media_assets || [],
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateForm(key, value) {
    setForm((previous) => {
      const next = {
        ...previous,
        [key]: value,
      };

      if (key === "product_category" && value === "fallback") {
        next.response_type = "text";
        next.match_type = "smart";
        next.media_asset_id = "";
        next.default_product_response = false;
        next.handoff = false;
        next.salesperson_id = null;
        next.contact_tag = "manual_followup_required";
        next.priority = 1000;
      }

      if (
        next.product_category === "general" ||
        next.product_category === "fallback" ||
        next.match_type !== "smart"
      ) {
        next.default_product_response = false;
      }

      return next;
    });
  }

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
  }

  function editRule(rule) {
    if (rule.active) {
      setError("Disable this rule before editing.");
      return;
    }

    setEditingId(rule.id);

    setForm({
      name: rule.name || "",
      product_category: rule.product_category || "general",
      response_type: rule.response_type || "text",
      match_type: rule.match_type || "smart",
      keywords: (rule.keywords || []).join("\n"),
      reply: rule.reply || "",
      media_asset_id: rule.media_asset_id ? String(rule.media_asset_id) : "",
      contact_tag: rule.contact_tag || "",
      priority: rule.priority || 100,
      default_product_response: Boolean(rule.default_product_response),
      handoff: Boolean(rule.handoff),
      salesperson_id: rule.salesperson_id ?? null,
    });

    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function uploadMedia(file) {
    if (!file || uploading || busy) return;

    setError("");
    setNotice("");

    const allowedTypes = MIME_TYPES[form.response_type] || [];

    if (!allowedTypes.includes(file.type)) {
      setError("Selected file does not match the response type.");
      return;
    }

    const maxSize =
      form.response_type === "image" ? 4 * 1024 * 1024 : 20 * 1024 * 1024;

    if (file.size > maxSize) {
      setError(
        form.response_type === "image"
          ? "Image must be below 4 MB."
          : "Attachment must be below 20 MB.",
      );
      return;
    }

    setUploading(true);

    try {
      const body = new FormData();

      body.append("file", file);

      const result = await apiRequest("/admin/response-automations/media", {
        method: "POST",
        body,
      });

      if (!result?.id) {
        throw new Error("Upload completed but media ID is missing.");
      }

      setForm((previous) => ({
        ...previous,
        media_asset_id: String(result.id),
      }));

      await loadData();

      setNotice(`Attachment uploaded successfully: ${file.name}`);
    } catch (err) {
      setError(err.message || "Unable to upload attachment.");
    } finally {
      setUploading(false);
    }
  }

  async function saveRule(event) {
    event.preventDefault();

    if (busy || uploading) return;

    setError("");
    setNotice("");

    const keywords = [
      ...new Set(
        form.keywords
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];

    if (!form.name.trim()) {
      setError("Enter a response name.");
      return;
    }

    if (!keywords.length || keywords.length > 50) {
      setError("Enter between 1 and 50 trigger phrases.");
      return;
    }

    if (form.response_type !== "text" && !form.media_asset_id) {
      setError("Select a media attachment.");
      return;
    }

    if (form.response_type === "text" && !form.reply.trim()) {
      setError("Enter an automatic reply.");
      return;
    }

    const priority = Number(form.priority);

    if (!Number.isInteger(priority) || priority < 1 || priority > 1000) {
      setError("Priority must be between 1 and 1000.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      product_category: form.product_category,
      response_type: form.response_type,
      match_type: form.match_type,
      keywords,
      reply: form.reply.trim(),
      media_asset_id:
        form.response_type === "text" ? null : Number(form.media_asset_id),
      contact_tag: form.contact_tag.trim() || null,
      priority,

      default_product_response:
        form.product_category !== "general" &&
        form.match_type === "smart" &&
        Boolean(form.default_product_response),

      handoff: form.handoff,
      salesperson_id: form.salesperson_id,
    };

    setBusy(true);

    try {
      await apiRequest(editingId ? `${API}/${editingId}` : API, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });

      setNotice(
        editingId
          ? "Response rule updated."
          : "Response rule created as disabled.",
      );

      closeForm();

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleRule(rule) {
    if (busy) return;

    const nextActive = !rule.active;

    if (nextActive && !data.enabled) {
      setError("Global response automation is disabled on the server.");
      return;
    }

    if (
      !window.confirm(`${nextActive ? "Enable" : "Disable"} "${rule.name}"?`)
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await apiRequest(`${API}/${rule.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          active: nextActive,
        }),
      });

      setNotice(
        nextActive ? "Response rule enabled." : "Response rule disabled.",
      );

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function runTest() {
    if (!testMessage.trim() || testing) return;

    setTesting(true);
    setTestResult(null);
    setError("");

    try {
      const result = await apiRequest(`${API}/test`, {
        method: "POST",
        body: JSON.stringify({
          message: testMessage.trim(),
        }),
      });

      setTestResult(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  }

  const rules = data.rules;
  const assets = data.media_assets;

  const activeCount = rules.filter((rule) => rule.active).length;

  const availableAssets = assets.filter((asset) =>
    MIME_TYPES[form.response_type]?.includes(asset.mime),
  );

  const filteredRules = rules.filter((rule) => {
    const matchesSearch = [
      rule.name,
      rule.product_category,
      ...(rule.keywords || []),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      (filter === "active" && rule.active) ||
      (filter === "disabled" && !rule.active);

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">
            <Bot size={26} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Global Response Automation
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Automatically respond to customer enquiries without a marketing
              campaign.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            className={buttonClass}
            onClick={loadData}
            disabled={loading || busy}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            className={primaryClass}
            onClick={openCreate}
            disabled={busy || loading}
          >
            <Plus size={18} />
            Create Response
          </button>
        </div>
      </div>

      {/* SERVER STATUS */}

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div
          className={`h-3 w-3 rounded-full ${
            data.enabled ? "bg-emerald-500" : "bg-slate-400"
          }`}
        />

        <div>
          <p className="font-semibold text-slate-800">
            {loading
              ? "Checking server status..."
              : data.enabled
                ? "Global Automation Enabled"
                : "Global Automation Disabled"}
          </p>

          <p className="text-xs text-slate-500">
            Live sending is controlled by the backend. Current implementation is
            restricted to authorized test numbers.
          </p>
        </div>
      </div>

      {/* ALERTS */}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          <CheckCircle size={18} />
          {notice}
        </div>
      )}

      {/* STATISTICS */}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Total Rules", rules.length],
          ["Active Rules", activeCount],
          ["Disabled Rules", rules.length - activeCount],
          ["Media Assets", assets.length],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{label}</p>

            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <form
          onSubmit={saveRule}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Edit Global Response" : "Create Global Response"}
            </h2>

            <button
              type="button"
              className={buttonClass}
              disabled={busy || uploading}
              onClick={closeForm}
            >
              <X size={18} />
            </button>
          </div>

          <fieldset disabled={busy || uploading} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Response Name">
                <input
                  className={inputClass}
                  value={form.name}
                  maxLength={120}
                  onChange={(e) => updateForm("name", e.target.value)}
                  placeholder="Company Catalogue"
                  required
                />
              </Field>

              <Field label="Product Category">
                <select
                  className={inputClass}
                  value={form.product_category}
                  onChange={(e) =>
                    updateForm("product_category", e.target.value)
                  }
                >
                  {CATEGORIES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {/* TRIGGER NODE */}

            <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-bold tracking-wide text-emerald-700">
                TRIGGER — CUSTOMER MESSAGE
              </p>

              <Field label="Matching Method">
                <select
                  className={inputClass}
                  value={form.match_type}
                  onChange={(e) => updateForm("match_type", e.target.value)}
                >
                  <option value="smart">Smart Keyword Matching</option>

                  <option value="phrase">Contains Phrase</option>

                  <option value="exact">Exact Match</option>
                </select>
              </Field>

              <Field
                label="Trigger Keywords & Phrases"
                hint="Enter one phrase per line, or separate phrases with commas."
              >
                <textarea
                  className={inputClass}
                  rows={6}
                  value={form.keywords}
                  placeholder={
                    "catalogue\n" +
                    "send me your catalogue\n" +
                    "share brochure\n" +
                    "catalogue pampinchandi"
                  }
                  onChange={(e) => updateForm("keywords", e.target.value)}
                  required
                />
              </Field>

              {form.product_category !== "general" &&
                form.match_type === "smart" && (
                  <div className="rounded-xl border border-emerald-300 bg-white p-4">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-emerald-700"
                        checked={Boolean(form.default_product_response)}
                        onChange={(e) =>
                          updateForm(
                            "default_product_response",
                            e.target.checked,
                          )
                        }
                        disabled={busy || uploading}
                      />

                      <div>
                        <p className="text-sm font-semibold text-emerald-800">
                          Default Product Response
                        </p>

                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          Automatically send this response when a customer
                          mentions this product without requesting a specific
                          catalogue, video or photo.
                        </p>

                        <p className="mt-2 text-xs font-medium text-emerald-700">
                          Only one default response is allowed per product
                          category.
                        </p>
                      </div>
                    </label>
                  </div>
                )}

              <Field
                label="Priority"
                hint="Lower numbers have higher priority."
              >
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className={inputClass}
                  value={form.priority}
                  onChange={(e) => updateForm("priority", e.target.value)}
                />
              </Field>
            </div>

            <ArrowDown size={22} className="mx-auto text-slate-400" />

            {/* RESPONSE ACTION */}

            <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-xs font-bold tracking-wide text-blue-700">
                ACTION 01 — SEND RESPONSE
              </p>

              <Field label="Response Type">
                <select
                  className={inputClass}
                  value={form.response_type}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      response_type: e.target.value,
                      media_asset_id: "",
                    }))
                  }
                >
                  {RESPONSE_TYPES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>

              {form.response_type !== "text" && (
                <Field
                  label="Select Existing Attachment"
                  hint="Reuse a file already stored in your media library."
                >
                  <select
                    className={inputClass}
                    value={form.media_asset_id}
                    onChange={(e) =>
                      updateForm("media_asset_id", e.target.value)
                    }
                    required
                  >
                    <option value="">Choose an attachment</option>

                    {availableAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.filename} (#{asset.id})
                      </option>
                    ))}
                  </select>

                  {!availableAssets.length && (
                    <p className="mt-2 text-xs text-amber-700">
                      No matching attachments are available.
                    </p>
                  )}
                </Field>
              )}

              {form.response_type !== "text" && (
                <Field
                  label="Upload New Attachment"
                  hint={
                    form.response_type === "image"
                      ? "Supported: JPG, PNG — Maximum 4 MB"
                      : form.response_type === "video"
                        ? "Supported: MP4 — Maximum 20 MB"
                        : "Supported: PDF — Maximum 20 MB"
                  }
                >
                  <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-5">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <FileText size={32} className="text-slate-400" />

                      <p className="text-sm font-semibold text-slate-700">
                        Upload a new attachment
                      </p>

                      <p className="text-xs text-slate-500">
                        Uploaded files will be saved in your shared media
                        library.
                      </p>

                      <label
                        className={`${primaryClass} ${
                          uploading || busy
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }`}
                      >
                        {uploading ? "Uploading..." : "Choose File"}

                        <input
                          type="file"
                          className="hidden"
                          disabled={uploading || busy}
                          accept={
                            form.response_type === "document"
                              ? ".pdf"
                              : form.response_type === "video"
                                ? ".mp4"
                                : ".jpg,.jpeg,.png"
                          }
                          onChange={(e) => {
                            const file = e.target.files?.[0];

                            if (file) {
                              uploadMedia(file);
                            }

                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </Field>
              )}

              <Field label="Automatic Reply Message">
                <textarea
                  rows={6}
                  className={inputClass}
                  value={form.reply}
                  maxLength={form.response_type === "text" ? 4096 : 1024}
                  onChange={(e) => updateForm("reply", e.target.value)}
                  placeholder="Thank you for your interest in HYTOMA Automation..."
                />

                <p className="mt-1 text-right text-xs text-slate-500">
                  {form.reply.length}/
                  {form.response_type === "text" ? 4096 : 1024}
                </p>
              </Field>
            </div>

            <ArrowDown size={22} className="mx-auto text-slate-400" />

            {/* CONTACT TAG */}

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="mb-4 text-xs font-bold tracking-wide text-amber-700">
                ACTION 02 — CONTACT TAGGING
              </p>

              <Field
                label="Contact Tag (Optional)"
                hint="Saved in the rule. Automatic tag execution will be added in the next backend upgrade."
              >
                <input
                  className={inputClass}
                  value={form.contact_tag}
                  maxLength={80}
                  placeholder="catalogue_requested"
                  onChange={(e) => updateForm("contact_tag", e.target.value)}
                />
              </Field>
            </div>

            {/* FUTURE HANDOFF */}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold tracking-wide text-slate-600">
                ACTION 03 — SALES HANDOFF
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Sales handoff will be available after the backend execution
                integration is completed.
              </p>
            </div>
          </fieldset>

          {/* FORM ACTIONS */}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              className={buttonClass}
              onClick={closeForm}
              disabled={busy || uploading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className={primaryClass}
              disabled={busy || uploading}
            >
              {busy
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Create Response"}
            </button>
          </div>
        </form>
      )}

      <GlobalResponseControls />

      {/* GLOBAL RESPONSE ANALYTICS */}

      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowAnalytics((previous) => !previous)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:bg-slate-50"
        >
          <div className="text-left">
            <p className="font-bold text-slate-900">
              Global Response Analytics
            </p>

            <p className="mt-1 text-xs text-slate-500">
              View customer enquiries, product interests and response
              performance.
            </p>
          </div>

          <span className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
            {showAnalytics ? "Hide Analytics" : "View Analytics"}
          </span>
        </button>

        {showAnalytics && <GlobalResponseAnalytics />}
        
      </div>

      {/* MESSAGE TESTER */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <MessageSquare size={20} />
          Smart Response Tester
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Test customer messages against saved rules, including disabled rules.
          No WhatsApp message is sent.
        </p>

        <textarea
          rows={3}
          className={`${inputClass} mt-4`}
          value={testMessage}
          onChange={(e) => {
            setTestMessage(e.target.value);
            setTestResult(null);
          }}
          placeholder="Can you please send me your catalogue?"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            "Catalogue",
            "Send me your catalogue",
            "Catalogue kavali",
            "Share brochure",
            "Pergola",
            "Sunroom",
            "Send catalogue for pergola",
            "Pergola photos",
            "Pergola video",
            "Door lock",
            "Smart lock images",
            "Sensors",
            "Smart switches",
            "Curtain automation",
            "Gate automation",
            "Video doorbell",
            "Send product videos",
            "Pergola price",
            "Do not send catalogue",
          ].map((message) => (
            <button
              key={message}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
              onClick={() => {
                setTestMessage(message);
                setTestResult(null);
              }}
            >
              {message}
            </button>
          ))}
        </div>

        <button
          className={`${primaryClass} mt-4`}
          onClick={runTest}
          disabled={!testMessage.trim() || testing}
        >
          <PlayCircle size={17} />

          {testing ? "Testing..." : "Test Message"}
        </button>

        {testResult && (
          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              {testResult.matched ? (
                <CheckCircle size={20} className="text-emerald-600" />
              ) : (
                <AlertCircle size={20} className="text-slate-500" />
              )}

              <p className="font-semibold text-slate-800">
                {testResult.matched
                  ? `Matched: ${testResult.rule_name}`
                  : "No Matching Response"}
              </p>
            </div>

            <p className="text-xs text-slate-500">
              Reason: {testResult.reason}
            </p>

            {testResult.matched && (
              <div className="space-y-2 text-sm text-slate-700">
                <p>
                  Matched keyword: <strong>{testResult.matched_keyword}</strong>
                </p>

                <p>Response type: {typeLabel(testResult.response_type)}</p>

                <p>
                  Attachment:{" "}
                  {assets.find(
                    (asset) =>
                      String(asset.id) === String(testResult.media_asset_id),
                  )?.filename || "None"}
                </p>

                <div className="whitespace-pre-wrap rounded-lg bg-white p-3">
                  {testResult.reply}
                </div>

                <p className="text-xs text-slate-500">
                  Simulation only — delivery and live eligibility have not been
                  tested.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* RULE FILTERS */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">Response Workflows</h2>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              className={`${inputClass} pl-9`}
              placeholder="Search workflows..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className={`${inputClass} !w-auto`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All Rules</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </div>

      {/* WORKFLOW CARDS */}

      {loading ? (
        <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
          Loading response workflows...
        </div>
      ) : filteredRules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Bot size={36} className="mx-auto mb-3 text-slate-400" />

          <p className="font-semibold text-slate-700">
            No response workflows found
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-3 lg:grid-cols-2">
          {filteredRules.map((rule) => {
            const Icon = responseIcon(rule.response_type);

            return (
              <div
                key={rule.id}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                {/* RULE HEADER */}

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">{rule.name}</h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {categoryLabel(rule.product_category)}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      rule.active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {rule.active ? "Active" : "Disabled"}
                  </span>
                </div>

                {/* TRIGGER */}

                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                  <p className="mb-2 text-xs font-semibold text-emerald-700">
                    CUSTOMER MESSAGE MATCH
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {(rule.keywords || []).map((keyword, index) => (
                      <span
                        key={`${keyword}-${index}`}
                        className="rounded-md bg-white px-2 py-1 text-xs text-emerald-800"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {rule.match_type} matching
                    {" · "}
                    Priority {rule.priority}
                  </p>

                  {rule.default_product_response && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle size={14} />
                      Default Product Response
                    </div>
                  )}
                </div>

                <ArrowDown size={18} className="mx-auto text-slate-400" />

                {/* SEND RESPONSE */}

                <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
                    <Icon size={17} />
                    SEND {typeLabel(rule.response_type).toUpperCase()}
                  </div>

                  {rule.media_filename && (
                    <div className="mt-3 break-all rounded-lg border border-blue-100 bg-white p-3">
                      <p className="text-xs text-slate-500">Attachment</p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {rule.media_filename}
                      </p>
                    </div>
                  )}

                  <p className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                    {rule.reply}
                  </p>
                </div>

                {/* CONTACT TAG NODE */}

                {rule.contact_tag && (
                  <>
                    <ArrowDown size={18} className="mx-auto text-slate-400" />

                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                      <p className="flex items-center gap-2 text-xs font-semibold text-amber-700">
                        <Tag size={15} />
                        CONFIGURED CONTACT TAG
                      </p>

                      <p className="mt-2 break-all text-sm font-medium text-slate-800">
                        {rule.contact_tag}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Applied after WhatsApp accepts the automatic response
                      </p>
                    </div>
                  </>
                )}

                {/* RULE CONTROLS */}

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    className={
                      rule.active
                        ? "inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 disabled:opacity-50"
                        : primaryClass
                    }
                    disabled={
                      busy || loading || (!rule.active && !data.enabled)
                    }
                    onClick={() => toggleRule(rule)}
                  >
                    {rule.active ? (
                      <PauseCircle size={16} />
                    ) : (
                      <PlayCircle size={16} />
                    )}

                    {rule.active ? "Disable" : "Enable"}
                  </button>

                  <button
                    className={buttonClass}
                    disabled={busy || rule.active}
                    onClick={() => editRule(rule)}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-slate-500">
        Global responses are independent of marketing campaigns. Existing
        campaign automation and customer qualification rules remain separate.
      </p>
    </div>
  );
}
