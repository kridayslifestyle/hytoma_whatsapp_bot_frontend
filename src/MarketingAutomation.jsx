import { useCallback, useEffect, useState } from "react";

import CampaignDetails from "./campaigns/CampaignDetails";

import { TemplatePreview } from "./campaigns/CampaignManager";

import { apiRequest } from "./api";

import AutomationStepContent, {
  prepareAutomationSteps,
  supportedTemplate,
} from "./AutomationStepContent";

import ResponseAutomation from "./ResponseAutomation";
import GlobalResponseAutomation from "./GlobalResponseAutomation";

const btn =
  "rounded-lg border border-slate-300 " +
  "bg-white px-4 py-2 text-sm font-semibold " +
  "hover:bg-slate-50 disabled:opacity-50";

const input =
  "mt-2 w-full rounded-lg border border-slate-300 " + "bg-white px-3 py-2";

const post = (path, body) =>
  apiRequest(path, {
    method: "POST",
    body: JSON.stringify(body),
  });

const newStep = () => ({
  template_id: "",
  condition: "delivered",
  delay_minutes: 1440,
  values: {},
  media_file: null,
});

const statusColors = {
  waiting: "bg-amber-100 text-amber-800",
  running: "bg-blue-100 text-blue-700",
  completed: "bg-emerald-100 text-emerald-700",
  queued: "bg-blue-100 text-blue-700",
  cancelled: "bg-red-100 text-red-700",
  empty: "bg-slate-100 text-slate-600",
  review: "bg-orange-100 text-orange-700",
  paused: "bg-amber-100 text-amber-800",
};

function FollowUpAutomation() {
  const [data, setData] = useState(null);

  const [templates, setTemplates] = useState([]);

  const [name, setName] = useState("");

  const [source, setSource] = useState("");

  const [steps, setSteps] = useState([newStep()]);

  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [campaignDetails, setCampaignDetails] = useState(null);

  const [openingCampaign, setOpeningCampaign] = useState(false);

  const [audience, setAudience] = useState(null);

  const shortDelay = steps.some((step) => step.delay_minutes < 1440);

  // =======================================================
  // SOURCE CAMPAIGN MODE
  // =======================================================

  const selectedCampaign = (data?.sources || []).find(
    (c) => String(c.id) === source,
  );

  const internal = selectedCampaign?.internal_test === true;

  const delays = [
    ...(internal ? [10, 30, 60] : []),

    1440,
    2880,
    4320,
    5760,
    7200,
    8640,
    10080,
  ];

  // =======================================================
  // UPDATE INDIVIDUAL STEP
  // =======================================================

  function changeStep(i, key, value) {
    setSteps((prev) =>
      prev.map((s, n) =>
        n === i
          ? {
              ...s,

              [key]: value,

              ...(key === "template_id"
                ? {
                    values: {},
                    media_file: null,
                  }
                : {}),
            }
          : s,
      ),
    );

    setConfirmed(false);
  }

  // =======================================================
  // ADD STEP
  // =======================================================

  function addStep() {
    if (steps.length >= 3) {
      return;
    }

    setSteps((prev) => [...prev, newStep()]);

    setConfirmed(false);
  }

  // =======================================================
  // REMOVE STEP
  // =======================================================

  function removeStep(index) {
    setSteps((prev) => prev.filter((_, i) => i !== index));

    setConfirmed(false);
  }

  useEffect(() => {
    setAudience(null);

    if (!source) return;

    let active = true;

    const params = new URLSearchParams({
      source_id: source,
      condition: steps[0].condition,
      short_delay: String(shortDelay),
    });

    apiRequest("/admin/automations/preview?" + params.toString())
      .then((result) => {
        if (active) {
          setAudience(result);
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
  }, [source, steps[0].condition, shortDelay]);

  async function openCampaign(campaignId) {
    if (!campaignId) return;

    setOpeningCampaign(true);
    setError("");
    setCampaignDetails(null);

    try {
      const result = await apiRequest("/admin/campaigns/" + campaignId);

      setCampaignDetails(result);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setOpeningCampaign(false);
    }
  }

  const onCampaignStatusChange = useCallback((id, status) => {
    setCampaignDetails((prev) => {
      if (!prev || prev.campaign.id !== id || prev.campaign.status === status) {
        return prev;
      }

      return {
        ...prev,
        campaign: {
          ...prev.campaign,
          status,
        },
      };
    });

    setData((prev) =>
      prev
        ? {
            ...prev,
            rules: prev.rules.map((rule) =>
              rule.child_id === id ? { ...rule, child_status: status } : rule,
            ),
          }
        : prev,
    );
  }, []);

  // =======================================================
  // LOAD AUTOMATION DATA
  // =======================================================

  async function refresh() {
    try {
      const result = await apiRequest("/admin/automations");

      setData(result);
    } catch (err) {
      setError(err.message);
    }
  }

  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {
    refresh();

    apiRequest("/admin/campaigns/templates")
      .then((result) => {
        setTemplates((result.templates || []).filter(supportedTemplate));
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

    if (
      busy ||
      !confirmed ||
      !data?.enabled ||
      !name.trim() ||
      !source ||
      !audience?.mode_enabled ||
      !audience?.eligible ||
      audience.eligible > audience.limit ||
      steps.some(
        (step) => !step.template_id || !delays.includes(step.delay_minutes),
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const preparedSteps = await prepareAutomationSteps(steps, templates);

      await post("/admin/automations", {
        name: name.trim(),
        source_id: Number(source),
        steps: preparedSteps,
        confirmed,
      });

      setName("");
      setSource("");
      setSteps([newStep()]);
      setConfirmed(false);

      setNotice(
        "Automation scheduled successfully. " +
          "Media saved. No messages sent yet.",
      );

      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // =======================================================
  // CANCEL WAITING STEP
  // =======================================================

  async function controlWorkflow(id, action) {
    const prompts = {
      pause: "Pause this workflow and all remaining follow-ups?",

      resume:
        "Resume this workflow? Pending recipients " + "will be checked again.",

      cancel:
        "Permanently cancel this workflow and " + "all remaining follow-ups?",
    };

    if (busy || !window.confirm(prompts[action])) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await post("/admin/automations/" + id + "/control", {
        action,
        confirmed: true,
      });

      const message =
        action === "resume"
          ? "Workflow resumed successfully."
          : action === "pause"
            ? "Workflow paused successfully."
            : "All remaining follow-ups cancelled.";

      setNotice(message);

      await refresh();
    } catch (err) {
      setError(err.message);

      await refresh();
    } finally {
      setBusy(false);
    }
  }

  // =======================================================
  // DELAY LABEL
  // =======================================================

  function delayLabel(minutes) {
    if (minutes < 60) {
      return minutes + " Minutes";
    }

    if (minutes === 60) {
      return "1 Hour";
    }

    const days = minutes / 1440;

    return days + (days === 1 ? " Day" : " Days");
  }

  // =======================================================
  // PAGE
  // =======================================================

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <header>
        <h1 className="text-2xl font-bold text-slate-900">
          Marketing Automation
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Create multi-step automated follow-up workflows for your marketing
          campaigns.
        </p>
      </header>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
        >
          {error}
        </div>
      )}

      {/* SUCCESS */}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
          {notice}
        </div>
      )}

      {/* DISABLED */}

      {data && !data.enabled && (
        <div className="rounded-xl bg-amber-50 p-4 text-amber-800">
          Automatic sending is disabled.
        </div>
      )}

      {campaignDetails && (
        <CampaignDetails
          key={campaignDetails.campaign.id}
          details={campaignDetails}
          onClose={() => setCampaignDetails(null)}
          Preview={TemplatePreview}
          onStatusChange={onCampaignStatusChange}
        />
      )}

      {/* CREATE WORKFLOW */}

      <form
        onSubmit={activate}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <fieldset disabled={busy} className="space-y-4">
          <h2 className="text-lg font-semibold">Create Automation Workflow</h2>

          {/* NAME */}

          <label className="block text-sm font-medium">
            Automation Name
            <input
              className={input}
              placeholder="Interior Designer Follow-up Sequence"
              value={name}
              maxLength={100}
              required
              onChange={(e) => {
                setName(e.target.value);

                setConfirmed(false);
              }}
            />
          </label>

          {/* SOURCE */}

          <label className="block text-sm font-medium">
            Source Campaign
            <select
              className={input}
              value={source}
              required
              onChange={(e) => {
                setSource(e.target.value);

                setSteps((prev) =>
                  prev.map((step) => ({
                    ...step,
                    delay_minutes: 1440,
                  })),
                );

                setConfirmed(false);
              }}
            >
              <option value="">Select Completed Campaign</option>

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

          {/* MODE INFORMATION */}

          {source && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  "rounded-full px-3 py-1 " +
                  "text-xs font-semibold " +
                  (internal
                    ? "bg-blue-100 text-blue-700"
                    : "bg-emerald-100 text-emerald-700")
                }
              >
                {internal
                  ? "Internal Test Eligible"
                  : selectedCampaign?.send_mode === "pilot"
                    ? "Pilot Mode"
                    : "Production Mode"}
              </span>

              <span className="text-xs text-slate-500">
                {internal
                  ? "Short delays use pilot sending mode."
                  : "Minimum follow-up delay: 24 hours."}
              </span>
            </div>
          )}

          {/* TRIGGER NODE */}

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-600">
              Trigger
            </p>

            <h3 className="mt-1 font-semibold text-teal-900">
              Source Campaign Completed
            </h3>

            <p className="mt-1 text-sm text-teal-700">
              {selectedCampaign?.name || "Select a completed campaign"}
            </p>
          </div>

          {/* FOLLOW-UP STEPS */}

          {steps.map((step, index) => {
            const selectedTemplate = templates.find(
              (t) => String(t.id) === step.template_id,
            );

            return (
              <div key={index} className="space-y-3">
                <div className="flex justify-center text-xl text-slate-400">
                  ↓
                </div>

                <div className="space-y-4 rounded-xl border border-slate-200 p-5">
                  {/* STEP HEADER */}

                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-900">
                      Follow-up {index + 1}
                    </h3>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                        Step {index + 1}
                      </span>

                      {index > 0 && (
                        <button
                          type="button"
                          className={btn + " text-red-700"}
                          disabled={busy}
                          onClick={() => removeStep(index)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* DELAY */}

                  <label className="block text-sm font-medium">
                    {index === 0
                      ? "Wait After Activation"
                      : "Wait After Previous Campaign Completes"}

                    <select
                      className={input}
                      value={step.delay_minutes}
                      onChange={(e) =>
                        changeStep(
                          index,
                          "delay_minutes",
                          Number(e.target.value),
                        )
                      }
                    >
                      {delays.map((delay) => (
                        <option key={delay} value={delay}>
                          {delayLabel(delay)}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* CONDITION */}

                  <label className="block text-sm font-medium">
                    Follow-up Condition
                    <select
                      className={input}
                      value={step.condition}
                      onChange={(e) =>
                        changeStep(index, "condition", e.target.value)
                      }
                    >
                      <option value="delivered">
                        Delivered or read, no reply
                      </option>

                      <option value="read">Read, no reply</option>
                    </select>
                  </label>

                  {/* TEMPLATE */}

                  <label className="block text-sm font-medium">
                    Approved Follow-up Template
                    <select
                      className={input}
                      value={step.template_id}
                      required
                      onChange={(e) =>
                        changeStep(index, "template_id", e.target.value)
                      }
                    >
                      <option value="">Select Template</option>

                      {templates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}

                          {" ("}

                          {template.language}

                          {")"}
                        </option>
                      ))}
                    </select>
                  </label>

                  <AutomationStepContent
                    template={templates.find(
                      (t) => String(t.id) === String(step.template_id),
                    )}
                    step={step}
                    disabled={busy}
                    onChange={(key, value) => changeStep(i, key, value)}
                  />
                </div>
              </div>
            );
          })}

          {/* ADD STEP */}

          <button
            type="button"
            className={btn + " w-full border-dashed text-emerald-700"}
            disabled={busy || steps.length >= 3}
            onClick={addStep}
          >
            + Add Follow-up
          </button>

          {steps.length >= 3 && (
            <p className="text-center text-xs text-slate-500">
              Maximum 3 follow-up steps reached.
            </p>
          )}

          {/* END NODE */}

          <div className="flex justify-center text-xl text-slate-400">↓</div>

          <div className="rounded-xl bg-emerald-50 p-4 text-center">
            <p className="font-semibold text-emerald-700">End Automation</p>

            <p className="mt-1 text-xs text-slate-600">
              No further automated follow-ups after the final step.
            </p>
          </div>

          {/* WORKFLOW SUMMARY */}

          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <p className="font-semibold">Workflow Summary</p>

            <p className="mt-2">Total Follow-up Steps: {steps.length}</p>

            <p className="mt-2">
              Each step rechecks customer replies, delivery status and marketing
              eligibility. Contacts who reply or opt out will not receive
              subsequent follow-ups.
            </p>

            <p className="mt-2 text-xs">
              This version supports approved templates without media or dynamic
              variables.
            </p>
          </div>

          {/* CONFIRMATION */}

          <label className="flex items-start gap-3 text-sm">
            {source && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Follow-up Audience Preview
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Current estimated recipients for the first follow-up.
                  </p>
                </div>

                {!audience ? (
                  <p className="text-sm text-slate-500">Checking audience...</p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-sm text-slate-500">
                          Original Recipients
                        </p>
                        <p className="mt-2 text-2xl font-bold">
                          {audience.total}
                        </p>
                      </div>

                      <div className="rounded-xl bg-emerald-50 p-4">
                        <p className="text-sm text-emerald-700">
                          Eligible Contacts
                        </p>
                        <p className="mt-2 text-2xl font-bold text-emerald-700">
                          {audience.eligible}
                        </p>
                      </div>

                      <div className="rounded-xl bg-red-50 p-4">
                        <p className="text-sm text-red-700">
                          Excluded Contacts
                        </p>
                        <p className="mt-2 text-2xl font-bold text-red-700">
                          {audience.total - audience.eligible}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 text-sm">
                      {[
                        ["Failed delivery", audience.failed],
                        ["Not delivered", audience.not_delivered],
                        ["Not read", audience.not_read],
                        ["Other exclusions", audience.other_excluded],
                      ].map(([label, count]) => (
                        <div
                          key={label}
                          className="flex justify-between border-b border-slate-100 pb-2"
                        >
                          <span className="text-slate-600">{label}</span>

                          <span className="font-semibold">{count}</span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg bg-slate-50 p-3 text-sm">
                      <p>
                        Sending mode:{" "}
                        <strong className="capitalize">{audience.mode}</strong>
                      </p>

                      <p>Maximum recipients: {audience.limit}</p>

                      <p className="mt-2 text-slate-500">
                        Audience eligibility will be checked again before the
                        scheduled follow-up.
                      </p>
                    </div>

                    {!audience.mode_enabled && (
                      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                        The selected sending mode is currently disabled.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
            <input
              type="checkbox"
              checked={confirmed}
              className="mt-1 h-4 w-4 accent-emerald-600"
              onChange={(e) => setConfirmed(e.target.checked)}
            />

            <span>
              I authorize all configured automatic follow-ups for eligible
              contacts.
            </span>
          </label>

          {/* ACTIVATE */}

          <button
            type="submit"
            className={
              "rounded-lg bg-emerald-700 px-5 py-3 " +
              "text-sm font-semibold text-white " +
              "hover:bg-emerald-800 disabled:opacity-50"
            }
            disabled={
              busy ||
              !confirmed ||
              !data?.enabled ||
              !audience?.mode_enabled ||
              !audience?.eligible ||
              audience.eligible > audience.limit
            }
          >
            {busy ? "Processing..." : "Activate Workflow"}
          </button>
        </fieldset>
      </form>

      {/* WORKFLOW HISTORY */}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Automation Workflows</h2>

          <button type="button" className={btn} onClick={refresh}>
            Refresh
          </button>
        </div>

        {!data ? (
          <p className="text-slate-500">Loading...</p>
        ) : !data.rules.length ? (
          <p className="py-8 text-center text-slate-500">
            No workflows created yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {[
                    "Workflow",
                    "Step",
                    "Due Date (IST)",
                    "Status",
                    "Action",
                  ].map((heading) => (
                    <th key={heading} className="p-3">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {data.rules.map((r) => {
                  const status =
                    r.state === "cancelled" || r.child_status === "cancelled"
                      ? "cancelled"
                      : r.paused_at
                        ? "paused"
                        : r.child_status || r.state;

                  return (
                    <tr key={r.id} className="border-t border-slate-100">
                      {/* WORKFLOW */}

                      <td className="p-3">
                        <p className="font-semibold">{r.name}</p>

                        <p className="mt-1 text-xs text-slate-500">
                          {r.source_name}

                          {" → "}

                          {r.template_name}
                        </p>
                      </td>

                      {/* STEP */}

                      <td className="p-3">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                          {r.step_no || 1}

                          {" / "}

                          {r.total_steps || 1}
                        </span>
                      </td>

                      {/* DATE */}

                      <td className="p-3 whitespace-nowrap">
                        {new Date(r.due_at).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>

                      {/* STATUS */}

                      <td className="p-3">
                        <span
                          className={
                            "rounded-full px-3 py-1 " +
                            "text-xs font-semibold capitalize " +
                            (statusColors[status] ||
                              "bg-slate-100 text-slate-600")
                          }
                        >
                          {status === "empty"
                            ? "No eligible contacts"
                            : status === "review"
                              ? "Needs review"
                              : status}
                        </span>
                      </td>

                      {/* ACTION */}

                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* WORKFLOW CONTROLS */}

                          {r.latest_step &&
                            (r.state === "waiting" ||
                              (r.state === "queued" &&
                                (["running", "paused"].includes(
                                  r.child_status,
                                ) ||
                                  (r.child_status === "completed" &&
                                    r.remaining_count > 0)))) && (
                              <>
                                {/* RESUME BUTTON */}

                                {r.paused_at ? (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      controlWorkflow(r.id, "resume")
                                    }
                                    className="
                inline-flex items-center justify-center
                rounded-lg border border-emerald-200
                bg-emerald-50 px-4 py-2
                text-sm font-semibold text-emerald-700
                hover:bg-emerald-100
                disabled:opacity-50
              "
                                  >
                                    Resume
                                  </button>
                                ) : (
                                  r.child_status !== "paused" && (
                                    /* PAUSE BUTTON */

                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        controlWorkflow(r.id, "pause")
                                      }
                                      className="
                inline-flex items-center justify-center
                rounded-lg border border-amber-200
                bg-amber-50 px-4 py-2
                text-sm font-semibold text-amber-700
                hover:bg-amber-100
                disabled:opacity-50
              "
                                    >
                                      Pause
                                    </button>
                                  )
                                )}

                                {/* CANCEL WORKFLOW BUTTON */}

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    controlWorkflow(r.id, "cancel")
                                  }
                                  className="
              inline-flex items-center justify-center
              rounded-lg border border-red-200
              bg-red-50 px-4 py-2
              text-sm font-semibold text-red-700
              hover:bg-red-100
              disabled:opacity-50
            "
                                >
                                  Cancel workflow
                                </button>
                              </>
                            )}

                          {/* CANCEL WORKFLOW NEEDING REVIEW */}

                          {r.latest_step && r.state === "review" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => controlWorkflow(r.id, "cancel")}
                              className="
          rounded-lg border border-red-200
          bg-red-50 px-4 py-2
          text-sm font-semibold text-red-700
          hover:bg-red-100
          disabled:opacity-50
        "
                            >
                              Cancel workflow
                            </button>
                          )}

                          {/* VIEW CAMPAIGN BUTTON */}

                          {r.child_id && (
                            <button
                              type="button"
                              disabled={openingCampaign || busy}
                              onClick={() => openCampaign(r.child_id)}
                              className="
          inline-flex items-center justify-center
          rounded-lg border border-emerald-200
          bg-emerald-50 px-4 py-2
          text-sm font-semibold text-emerald-700
          transition-colors hover:bg-emerald-100
          disabled:opacity-50
        "
                            >
                              {openingCampaign
                                ? "Opening..."
                                : `Campaign #${r.child_id}`}
                            </button>
                          )}

                          {/* NO AVAILABLE ACTION */}

                          {!r.child_id &&
                            (!r.latest_step ||
                              ["cancelled", "empty"].includes(r.state)) && (
                              <span className="text-slate-400">—</span>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}


export default function MarketingAutomation() {
  const [activeTab, setActiveTab] = useState("followup");

  const tabs = [
    {
      id: "followup",
      label: "Follow-up Automation",
      description: "Automated campaign follow-up sequences",
    },
    {
      id: "response",
      label: "Campaign Response Automation",
      description: "Keyword and Quick Reply workflows",
    },
    {
      id: "global",
      label: "Global Response Automation",
      description: "Smart responses to direct customer enquiries",
    },
  ];

  return (
    <div className="space-y-5">

      {/* AUTOMATION NAVIGATION */}

      <div className="rounded-2xl border border-slate-200 bg-white p-4">

        <div className="mb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Marketing Automation
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Manage campaign follow-ups, customer responses
            and incoming WhatsApp enquiries.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Automation sections"
          className="grid gap-3 md:grid-cols-3"
        >

          {tabs.map((tab) => {

            const selected = activeTab === tab.id;

            return (

              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  selected
                    ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >

                <div className="flex items-center gap-2">

                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      selected
                        ? "bg-emerald-600"
                        : "bg-slate-300"
                    }`}
                  />

                  <span
                    className={`text-sm font-semibold ${
                      selected
                        ? "text-emerald-800"
                        : "text-slate-700"
                    }`}
                  >
                    {tab.label}
                  </span>

                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {tab.description}
                </p>

              </button>

            );

          })}

        </div>

      </div>


      {/* FOLLOW-UP AUTOMATION */}

      {activeTab === "followup" && (
        <FollowUpAutomation />
      )}


      {/* CAMPAIGN RESPONSE AUTOMATION */}

      {activeTab === "response" && (
        <ResponseAutomation />
      )}


      {/* GLOBAL RESPONSE AUTOMATION */}

      {activeTab === "global" && (
        <GlobalResponseAutomation />
      )}

    </div>
  );
}



