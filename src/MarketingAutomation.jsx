import { useEffect, useState } from "react";

import { apiRequest } from "./api";

const btn =
  "rounded-lg border border-slate-300 " +
  "px-4 py-2 text-sm font-semibold " +
  "disabled:opacity-50";

const input =
  "w-full rounded-lg border border-slate-300 " + "bg-white px-3 py-2";

const post = (path, body) =>
  apiRequest(path, {
    method: "POST",
    body: JSON.stringify(body),
  });

export default function MarketingAutomation() {
  const [data, setData] = useState(null);

  const [templates, setTemplates] = useState([]);

  const [name, setName] = useState("");

  const [source, setSource] = useState("");

  const [template, setTemplate] = useState("");

  const [condition, setCondition] = useState("delivered");

  const [delayMinutes, setDelayMinutes] = useState("1440");

  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const selectedCampaign = (data?.sources || []).find(
    (campaign) => String(campaign.id) === String(source),
  );

  const isPilot = selectedCampaign?.internal_test === true;

  const delayOptions = [
    ...(isPilot
      ? [
          { value: 10, label: "10 Minutes" },
          { value: 30, label: "30 Minutes" },
          { value: 60, label: "1 Hour" },
        ]
      : []),

    { value: 1440, label: "1 Day" },
    { value: 2880, label: "2 Days" },
    { value: 4320, label: "3 Days" },
    { value: 5760, label: "4 Days" },
    { value: 7200, label: "5 Days" },
    { value: 8640, label: "6 Days" },
    { value: 10080, label: "7 Days" },
  ];

  // =======================================================
  // LOAD AUTOMATIONS
  // =======================================================

  async function refresh() {
    try {
      const result = await apiRequest("/admin/automations");

      setData(result);

      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  // =======================================================
  // INITIAL DATA
  // =======================================================

  useEffect(() => {
    refresh();

    apiRequest("/admin/campaigns/templates")
      .then((result) => {
        const supportedTemplates = (result.templates || []).filter(
          (t) =>
            !(t.components || []).some(
              (c) =>
                (c.type === "HEADER" && c.format !== "TEXT") ||
                JSON.stringify(c).includes("{{"),
            ),
        );

        setTemplates(supportedTemplates);
      })

      .catch((err) => {
        setError(err.message);
      });

    const timer = setInterval(refresh, 10000);

    return () => clearInterval(timer);
  }, []);

  // =======================================================
  // ACTIVATE WORKFLOW
  // =======================================================

  async function activate(event) {
    event.preventDefault();

    if (busy || !confirmed || !data?.enabled) {
      return;
    }

    setBusy(true);

    setError("");

    setNotice("");

    try {
      await post("/admin/automations", {
        name: name.trim(),

        source_id: Number(source),

        template_id: template,

        condition,

        delay_minutes: Number(delayMinutes),

        confirmed,
      });

      setName("");

      setSource("");

      setTemplate("");

      setConfirmed(false);

      setNotice("Automation scheduled. No messages sent yet.");

      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // =======================================================
  // CANCEL AUTOMATION
  // =======================================================

  async function cancel(id) {
    if (busy || !window.confirm("Cancel this waiting follow-up?")) {
      return;
    }

    setBusy(true);

    try {
      await post("/admin/automations/" + id + "/cancel", {});

      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // =======================================================
  // DASHBOARD UI
  // =======================================================

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}

      <header>
        <h1 className="text-2xl font-bold">Marketing Automation</h1>

        <p className="mt-1 text-sm text-slate-500">
          Schedule follow-ups for delivered campaigns without customer replies.
        </p>
      </header>

      {/* ERROR MESSAGE */}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      {/* SUCCESS MESSAGE */}

      {notice && (
        <p className="rounded-lg bg-emerald-50 p-3 text-emerald-700">
          {notice}
        </p>
      )}

      {/* AUTOMATION DISABLED MESSAGE */}

      {data && !data.enabled && (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-800">
          Automatic sending is disabled.
        </p>
      )}

      {/* CREATE WORKFLOW */}

      <form
        onSubmit={activate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 className="text-lg font-semibold">Create Follow-up Workflow</h2>

        {/* AUTOMATION NAME */}

        <label className="block text-sm font-medium">
          Automation Name
          <input
            className={input + " mt-2"}
            placeholder="Interior Designer Follow-up"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
          />
        </label>

        {/* SOURCE CAMPAIGN */}

        <label className="block text-sm font-medium">
          Source Campaign (Completed)
          <select
            className={input + " mt-2"}
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setDelayMinutes("1440");
              setConfirmed(false);
            }}
            required
          >
            <option value="">Select Campaign</option>

            {(data?.sources || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.internal_test
                  ? " (Internal Test Eligible)"
                  : ` (${c.send_mode})`}
              </option>
            ))}
          </select>
        </label>

        {/* DELAY */}

        <label className="block text-sm font-medium">
          Wait After Activation
          <select
            className={input + " mt-2"}
            value={delayMinutes}
            onChange={(e) => {
              setDelayMinutes(e.target.value);
              setConfirmed(false);
            }}
            disabled={!source || busy}
            required
          >
            {delayOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {isPilot ? (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Authorized test contacts only. Short follow-ups run in pilot
                mode.
              </span>

              <span className="text-xs text-slate-500">
                Short delays are available for internal testing.
              </span>
            </div>
          ) : source ? (
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                Production Mode
              </span>

              <span className="text-xs text-slate-500">
                Minimum waiting period is 24 hours.
              </span>
            </div>
          ) : null}
        </label>

        {/* CONDITION */}

        <label className="block text-sm font-medium">
          Follow-up Condition
          <select
            className={input + " mt-2"}
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            <option value="delivered">Delivered or read, no reply</option>

            <option value="read">Read, no reply</option>
          </select>
        </label>

        {/* APPROVED TEMPLATE */}

        <label className="block text-sm font-medium">
          Approved Follow-up Template
          <select
            className={input + " mt-2"}
            value={template}
            onChange={(e) => {
              setTemplate(e.target.value);

              setConfirmed(false);
            }}
            required
          >
            <option value="">Select Template</option>

            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.language})
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-slate-500">
            Templates without media or variables are supported in this version.
          </span>
        </label>

        {/* WORKFLOW INFORMATION */}

        <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          At the scheduled time, eligible recipients are selected again.
          Customers who replied, received later outreach, opted out or
          experienced failed delivery are excluded. Existing campaign limits
          apply.
        </div>

        {/* CONFIRMATION */}

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-1 h-4 w-4 accent-emerald-600"
          />

          <span>
            I authorize the selected automatic follow-up for eligible contacts.
          </span>
        </label>

        {/* CREATE BUTTON */}

        <button
          type="submit"
          className={btn + " bg-emerald-700 text-white hover:bg-emerald-800"}
          disabled={busy || !confirmed || !data?.enabled}
        >
          {busy ? "Processing..." : "Activate Workflow"}
        </button>
      </form>

      {/* EXISTING AUTOMATIONS */}

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Automation Workflows</h2>

          <button className={btn} onClick={refresh}>
            Refresh
          </button>
        </div>

        {!data ? (
          <p className="text-slate-500">Loading...</p>
        ) : !data.rules.length ? (
          <p className="py-6 text-center text-slate-500">
            No workflows created yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {["Workflow", "Due Date (IST)", "Status", "Action"].map(
                    (heading) => (
                      <th key={heading} className="p-3">
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>

              <tbody>
                {data.rules.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    {/* WORKFLOW NAME */}

                    <td className="p-3">
                      <div className="font-semibold">{r.name}</div>

                      <div className="mt-1 text-xs text-slate-500">
                        {r.source_name}

                        {" → "}

                        {r.template_name}
                      </div>
                    </td>

                    {/* DUE DATE */}

                    <td className="p-3">
                      {new Date(r.due_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>

                    {/* STATUS */}

                    <td className="p-3">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {r.child_status || r.state}
                      </span>
                    </td>

                    {/* ACTIONS */}

                    <td className="p-3">
                      {r.state === "waiting" ? (
                        <button
                          className={btn + " text-red-700"}
                          disabled={busy}
                          onClick={() => cancel(r.id)}
                        >
                          Cancel
                        </button>
                      ) : r.child_id ? (
                        "Campaign #" + r.child_id
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
