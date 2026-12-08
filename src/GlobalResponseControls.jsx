import { useEffect, useState } from "react";

import {
  Bot,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

import { apiRequest } from "./api";

const PATH = "/admin/global-response-automations/controls";

export default function GlobalResponseControls() {

  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadControls() {

    setBusy(true);
    setError("");

    try {

      const result = await apiRequest(PATH);

      setData(result);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }
  }

  useEffect(() => {

    loadControls();

  }, []);

  async function changeStatus(paused) {

    const confirmed = window.confirm(

      paused

        ? "Pause automatic global responses? The existing qualification chatbot and marketing campaigns will continue working."

        : "Resume automatic global responses for eligible customers?"

    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const result = await apiRequest(PATH, {

        method: "PUT",

        body: JSON.stringify({
          paused,
          confirmed: true,
        }),

      });

      setData(result);

      setNotice(

        paused
          ? "Global responses paused successfully."
          : "Global responses resumed successfully."

      );

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }
  }

  const status = !data

    ? "Loading"

    : !data.server_enabled

      ? "Server Disabled"

      : data.paused

        ? "Paused"

        : "Active";

  return (

    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">

            <Bot size={26} />

          </div>

          <div>

            <h2 className="font-bold text-slate-900">
              Global Response Control
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Manage automatic customer responses.
            </p>

          </div>

        </div>

        <div className="flex items-center gap-2">

          <span
            className={
              "rounded-full px-3 py-1.5 text-xs font-semibold " +
              (
                data?.running

                  ? "bg-emerald-100 text-emerald-700"

                  : "bg-amber-100 text-amber-700"
              )
            }
          >
            {status}
          </span>

          <button
            type="button"
            onClick={loadControls}
            disabled={busy}
            aria-label="Refresh automation status"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={busy ? "animate-spin" : ""}
            />
          </button>

        </div>

      </div>

      {error && (

        <div
          role="alert"
          className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>

      )}

      {notice && (

        <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>

      )}

      {data && (

        <>

          <div
            className={
              "mt-5 rounded-lg p-4 text-sm " +
              (
                data.running

                  ? "bg-emerald-50 text-emerald-800"

                  : "bg-amber-50 text-amber-800"
              )
            }
          >

            {!data.server_enabled

              ? "Automation is disabled by the backend environment setting."

              : data.paused

                ? "Automatic global responses are currently paused."

                : "Automatic responses are enabled for all eligible customers."

            }

          </div>

          <div className="mt-4 divide-y divide-slate-100 text-sm">

            {[
              ["Customer Access", "All eligible customers"],
              ["Qualification Chatbot", "Unaffected"],
              ["Marketing Campaigns", "Unaffected"],
              ["Salesperson Assignment", "Manual"],
            ].map(([label, value]) => (

              <div
                key={label}
                className="flex items-center justify-between gap-3 py-3"
              >

                <span className="text-slate-500">
                  {label}
                </span>

                <span className="font-medium text-slate-800">
                  {value}
                </span>

              </div>

            ))}

          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">

            <div className="flex items-center gap-2 text-xs text-slate-500">

              <ShieldCheck size={17} />

              Existing chatbot remains unaffected.

            </div>

            {data.paused ? (

              <button
                type="button"
                disabled={busy || !data.server_enabled}
                onClick={() => changeStatus(false)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >

                <PlayCircle size={17} />

                Resume Automation

              </button>

            ) : (

              <button
                type="button"
                disabled={busy || !data.server_enabled}
                onClick={() => changeStatus(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >

                <PauseCircle size={17} />

                Pause Automation

              </button>

            )}

          </div>

          {data.updated_at && (

            <p className="mt-3 text-xs text-slate-400">

              Last updated:{" "}

              {new Date(data.updated_at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}

            </p>

          )}

        </>

      )}

    </section>

  );
}