
import { useEffect, useState } from "react";
import { apiRequest } from "./api";

const field =
  "w-full rounded-lg border border-slate-300 px-3 py-3";

const btn =
  "rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50";

const blank = {
  campaign_id: "",
  keyword: "",
  reply: "",
  handoff: false,
  salesperson_id: "",
};

export default function ResponseAutomation() {

  const [data, setData] = useState(null);
  const [people, setPeople] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  async function refresh() {
    setData(
      await apiRequest("/admin/response-automations")
    );
  }

  useEffect(() => {

    refresh().catch((e) => setError(e.message));

    apiRequest("/admin/salespeople")
      .then((r) =>
        setPeople(
          r.salespeople.filter((p) => p.is_active)
        )
      )
      .catch((e) => setError(e.message));

  }, []);

  async function save(e) {

    e.preventDefault();

    setBusy(true);
    setError("");

    try {

      await apiRequest("/admin/response-automations", {
        method: "POST",

        body: JSON.stringify({
          ...form,

          campaign_id: Number(form.campaign_id),

          salesperson_id:
            form.handoff && form.salesperson_id
              ? Number(form.salesperson_id)
              : null,
        }),
      });

      setForm(blank);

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

      await apiRequest(
        "/admin/response-automations/" + r.id,
        {
          method: "PATCH",

          body: JSON.stringify({
            active: !r.active,
          }),
        }
      );

      await refresh();

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">

      <div>
        <h2 className="text-xl font-semibold">
          Customer Response Automation
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Automatically respond to customer keywords
          and quick reply buttons.
        </p>
      </div>

      <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

        {data?.enabled
          ? "Pilot sending enabled — internal test numbers only."
          : "Automatic reply sending disabled."}

      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={save} className="space-y-4">

        {/* SOURCE CAMPAIGN */}

        <label className="block">

          <span className="mb-2 block font-medium">
            Source Campaign
          </span>

          <select
            className={field}
            required
            value={form.campaign_id}
            onChange={(e) =>
              update("campaign_id", e.target.value)
            }
          >
            <option value="">
              Select completed campaign
            </option>

            {(data?.campaigns || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}

          </select>

        </label>

        {/* KEYWORD */}

        <label className="block">

          <span className="mb-2 block font-medium">
            Trigger Keyword
          </span>

          <input
            className={field}
            required
            maxLength={80}
            placeholder="INTERESTED"
            value={form.keyword}
            onChange={(e) =>
              update("keyword", e.target.value)
            }
          />

          <p className="mt-1 text-xs text-slate-500">
            Exact keyword or quick reply button text.
            Matching is case-insensitive.
          </p>

        </label>

        {/* AUTOMATIC REPLY */}

        <label className="block">

          <span className="mb-2 block font-medium">
            Automatic Reply Message
          </span>

          <textarea
            className={field}
            required
            rows={5}
            maxLength={1000}
            placeholder="Thank you for your interest in HYTOMA..."
            value={form.reply}
            onChange={(e) =>
              update("reply", e.target.value)
            }
          />

        </label>

        {/* LEAD CREATION */}

        <div className="rounded-lg bg-slate-50 p-4">

          <label className="flex items-center gap-3">

            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-600"
              checked={form.handoff}
              onChange={(e) =>
                update("handoff", e.target.checked)
              }
            />

            Create or flag lead for sales follow-up

          </label>

          {/* SALESPERSON ASSIGNMENT */}

          {form.handoff && (
            <div className="mt-4">

              <p className="mb-2 text-sm font-medium">
                Assign Salesperson
              </p>

              <select
                className={field}
                value={form.salesperson_id}
                onChange={(e) =>
                  update(
                    "salesperson_id",
                    e.target.value
                  )
                }
              >

                <option value="">
                  Leave salesperson unassigned
                </option>

                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}

              </select>

            </div>
          )}

        </div>

        <button
          type="submit"
          disabled={busy || !data}
          className={
            btn +
            " bg-emerald-700 text-white hover:bg-emerald-800"
          }
        >
          {busy ? "Saving..." : "Create Response Rule"}
        </button>

      </form>

      {/* EXISTING RULES */}

      <div className="border-t pt-5">

        <div className="mb-4 flex items-center justify-between">

          <h3 className="text-lg font-semibold">
            Response Rules
          </h3>

          <button
            type="button"
            className={btn}
            onClick={() =>
              refresh().catch((e) => setError(e.message))
            }
          >
            Refresh
          </button>

        </div>

        {data && data.rules.length === 0 && (

          <p className="py-5 text-sm text-slate-500">
            No response rules created yet.
          </p>

        )}

        {(data?.rules || []).map((r) => (

          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-4 border-b py-4"
          >

            <div className="min-w-0 flex-1">

              <span className="rounded-md bg-emerald-50 px-2 py-1 text-sm font-semibold text-emerald-700">
                {r.keyword.toUpperCase()}
              </span>

              <p className="mt-2 text-sm font-medium">
                {r.campaign_name}
              </p>

              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-500">
                {r.reply}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Accepted responses: {r.accepted}
                {" · "}
                {r.handoff
                  ? "Lead handoff enabled"
                  : "Reply only"}
              </p>

            </div>

            <span
              className={
                "rounded-full px-3 py-1 text-xs font-semibold " +
                (r.active
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-100 text-slate-600")
              }
            >
              {r.active ? "Active" : "Disabled"}
            </span>

            <button
              type="button"
              disabled={busy}
              onClick={() => toggle(r)}
              className={
                btn +
                (r.active
                  ? " border-red-200 text-red-700"
                  : " border-emerald-200 text-emerald-700")
              }
            >
              {r.active ? "Disable" : "Enable"}
            </button>

          </div>

        ))}

      </div>

    </section>
  );
}
