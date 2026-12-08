import { useEffect, useState } from "react";

import {
  BarChart3,
  CalendarDays,
  Users,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Clock,
  FileText,
  Video,
  Image as ImageIcon,
  Tag,
  RefreshCw,
} from "lucide-react";

import { apiRequest } from "./api";

const API =
  "/admin/global-response-automations/analytics";

const CATEGORIES = {
  general: "General / Full Home Automation",
  door_lock: "Smart Door Locks",
  switchboard: "Smart Switchboards",
  curtain: "Curtain Automation",
  gate: "Gate Automation",
  pergola: "Pergola / Sunroom",
  sensor: "Smart Sensors",
  video_doorbell: "Video Doorbells",
  unknown: "Unknown / Historical",
};

const TAG_LABELS = {
  applied: "New tags applied",
  already_present: "Tags already present",
  not_configured: "No tag configured",
  failed: "Tagging failed",
  pending: "Pending review",
  contact_blocked: "Contact blocked",
  tag_limit_reached: "Tag limit reached",
  invalid_tag: "Invalid tag",
  not_recorded: "Historical / Not recorded",
};

const PRESETS = [
  ["today", "Today"],
  ["7", "Last 7 Days"],
  ["30", "Last 30 Days"],
  ["90", "Last 90 Days"],
  ["custom", "Custom Range"],
];

function todayIST() {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const value = (key) =>
    parts.find((part) => part.type === key)?.value;

  return `${value("year")}-${value("month")}-${value("day")}`;
}

function subtractDays(day, count) {
  const value = new Date(`${day}T00:00:00Z`);

  value.setUTCDate(value.getUTCDate() - count);

  return value.toISOString().slice(0, 10);
}

function createRange(days) {
  const end = todayIST();

  return {
    start: subtractDays(end, days - 1),
    end,
  };
}

function fillDaily(daily, range) {
  const rows = new Map(
    daily.map((item) => [item.day, item])
  );

  const result = [];

  let day = range.start;

  while (day <= range.end && result.length < 366) {
    result.push(
      rows.get(day) || {
        day,
        enquiries: 0,
        accepted: 0,
      }
    );

    day = subtractDays(day, -1);
  }

  return result;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function formatDateTime(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function stateColor(state) {
  switch (state) {
    case "accepted":
      return "bg-emerald-100 text-emerald-700";

    case "failed":
      return "bg-red-100 text-red-700";

    case "unknown":
      return "bg-amber-100 text-amber-800";

    case "pending":
    case "sending":
      return "bg-blue-100 text-blue-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

function MetricCard({
  label,
  value,
  icon: Icon,
  color,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">

      <div className="flex items-start justify-between gap-2">

        <div>
          <p className="text-sm text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-2xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <span className={`rounded-lg p-2.5 ${color}`}>
          <Icon size={22} />
        </span>

      </div>

    </div>
  );
}

export default function GlobalResponseAnalytics() {

  const [preset, setPreset] = useState("30");

  const [range, setRange] = useState(
    () => createRange(30)
  );

  const [customStart, setCustomStart] = useState(
    () => createRange(30).start
  );

  const [customEnd, setCustomEnd] = useState(
    () => todayIST()
  );

  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [dateError, setDateError] = useState("");

  const [refresh, setRefresh] = useState(0);

  useEffect(() => {

    let active = true;

    setLoading(true);
    setError("");
    setData(null);

    const params = new URLSearchParams({
      start: range.start,
      end: range.end,
    });

    apiRequest(`${API}?${params.toString()}`)
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err.message || "Unable to load analytics."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };

  }, [range.start, range.end, refresh]);

  function changePreset(value) {

    setPreset(value);

    setDateError("");

    if (value === "custom") {

      setCustomStart(range.start);
      setCustomEnd(range.end);

      return;
    }

    const days =
      value === "today" ? 1 : Number(value);

    setRange(createRange(days));
  }

  function applyCustomRange() {

    setDateError("");

    if (!customStart || !customEnd) {

      setDateError(
        "Select both start and end dates."
      );

      return;
    }

    if (customStart > customEnd) {

      setDateError(
        "Start date must be before or equal to end date."
      );

      return;
    }

    if (customEnd > todayIST()) {

      setDateError(
        "End date cannot be in the future."
      );

      return;
    }

    const difference =
      (
        new Date(`${customEnd}T00:00:00Z`) -
        new Date(`${customStart}T00:00:00Z`)
      ) / 86400000;

    if (difference > 365) {

      setDateError(
        "Select a date range of up to 366 days."
      );

      return;
    }

    setRange({
      start: customStart,
      end: customEnd,
    });
  }

  const summary = data?.summary || {};

  const products = data?.products || [];

  const workflows = data?.workflows || [];

  const activity = data?.recent_activity || [];

  const tagging = data?.tagging || [];

  const daily = fillDaily(
    data?.daily || [],
    range
  );

  const media = Object.fromEntries(
    (data?.response_types || []).map(
      (item) => [item.response_type, item.total]
    )
  );

  const maxProduct = Math.max(
    1,
    ...products.map(
      (item) => Number(item.enquiries)
    )
  );

  const maxDaily = Math.max(
    1,
    ...daily.map(
      (item) => Number(item.enquiries)
    )
  );

  return (

    <section className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">
            <BarChart3 size={26} />
          </div>

          <div>

            <h2 className="text-xl font-bold text-slate-900">
              Global Response Analytics
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Customer enquiries, product interests and
              automated response performance.
            </p>

          </div>

        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefresh((n) => n + 1)}
          className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />

          Refresh
        </button>

      </div>

      {/* DATE FILTERS */}

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">

        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <CalendarDays size={18} />
          Select Date Range
        </div>

        <div className="flex flex-wrap gap-2">

          {PRESETS.map(([value, label]) => (

            <button
              type="button"
              key={value}
              onClick={() => changePreset(value)}
              className={
                "rounded-lg border px-3 py-2 text-sm font-medium transition " +
                (
                  preset === value
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )
              }
            >
              {label}
            </button>

          ))}

        </div>

        {preset === "custom" && (

          <div className="grid items-end gap-3 sm:grid-cols-3">

            <label className="space-y-1">

              <span className="text-xs font-semibold text-slate-600">
                From Date
              </span>

              <input
                type="date"
                value={customStart}
                max={customEnd || todayIST()}
                onChange={(e) =>
                  setCustomStart(e.target.value)
                }
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />

            </label>

            <label className="space-y-1">

              <span className="text-xs font-semibold text-slate-600">
                To Date
              </span>

              <input
                type="date"
                value={customEnd}
                min={customStart}
                max={todayIST()}
                onChange={(e) =>
                  setCustomEnd(e.target.value)
                }
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />

            </label>

            <button
              type="button"
              onClick={applyCustomRange}
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Apply Date Range
            </button>

          </div>

        )}

        {dateError && (

          <p className="text-sm text-red-600">
            {dateError}
          </p>

        )}

        <p className="text-xs text-slate-500">
          Showing: {range.start} to {range.end}
          {" · "} Indian Standard Time (IST)
        </p>

      </div>

      {/* ERROR / LOADING */}

      {error && (

        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>

      )}

      {loading && (

        <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
          Loading analytics...
        </div>

      )}

      {data && !loading && (

        <>

          {/* OVERVIEW CARDS */}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <MetricCard
              label="Matched Enquiries"
              value={formatNumber(summary.total_enquiries)}
              icon={MessageSquare}
              color="bg-blue-50 text-blue-700"
            />

            <MetricCard
              label="Accepted Responses"
              value={formatNumber(summary.accepted)}
              icon={CheckCircle}
              color="bg-emerald-50 text-emerald-700"
            />

            <MetricCard
              label="Unique Customers"
              value={formatNumber(summary.unique_customers)}
              icon={Users}
              color="bg-violet-50 text-violet-700"
            />

            <MetricCard
              label="Accepted Rate"
              value={`${summary.accepted_rate ?? 0}%`}
              icon={BarChart3}
              color="bg-emerald-50 text-emerald-700"
            />

            <MetricCard
              label="Failed Responses"
              value={formatNumber(summary.failed)}
              icon={AlertCircle}
              color="bg-red-50 text-red-700"
            />

            <MetricCard
              label="Skipped Responses"
              value={formatNumber(summary.skipped)}
              icon={AlertCircle}
              color="bg-slate-100 text-slate-700"
            />

            <MetricCard
              label="Uncertain Responses"
              value={formatNumber(summary.unknown)}
              icon={AlertCircle}
              color="bg-amber-50 text-amber-700"
            />

            <MetricCard
              label="Pending Responses"
              value={formatNumber(summary.pending)}
              icon={Clock}
              color="bg-blue-50 text-blue-700"
            />

          </div>

          {/* DAILY ENQUIRY TREND */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <h3 className="font-bold text-slate-900">
              Daily Enquiry Trend
            </h3>

            <div className="flex flex-wrap gap-4 text-xs text-slate-500">

              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-600" />
                Accepted
              </span>

              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-100" />
                Other Enquiries
              </span>

            </div>

            <div className="overflow-x-auto">

              <div
                className="flex h-44 items-end gap-1"
                style={{
                  minWidth: Math.max(
                    300,
                    daily.length * 12
                  ),
                }}
              >

                {daily.map((item, index) => (

                  <div
                    key={item.day}
                    className="flex h-full min-w-0 flex-1 flex-col justify-end"
                  >

                    <div className="flex flex-1 items-end">

                      <div
                        className="flex w-full flex-col justify-end overflow-hidden rounded-t bg-emerald-100"
                        title={`${item.day}: ${item.enquiries} enquiries, ${item.accepted} accepted`}
                        style={{
                          height:
                            `${item.enquiries / maxDaily * 100}%`,
                        }}
                      >

                        <div
                          className="w-full bg-emerald-600"
                          style={{
                            height: item.enquiries
                              ? `${item.accepted / item.enquiries * 100}%`
                              : "0%",
                          }}
                        />

                      </div>

                    </div>

                    <span className="mt-2 h-4 truncate text-center text-[10px] text-slate-500">

                      {daily.length <= 14 ||
                      index === 0 ||
                      index === daily.length - 1 ||
                      index % Math.ceil(daily.length / 7) === 0
                        ? item.day.slice(5)
                        : ""}

                    </span>

                  </div>

                ))}

              </div>

            </div>

          </div>

          {/* PRODUCT INTEREST */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <h3 className="font-bold text-slate-900">
              Most Requested Products
            </h3>

            {!products.length && (

              <p className="py-6 text-center text-sm text-slate-500">
                No matched enquiries in this period.
              </p>

            )}

            {products.map((product) => (

              <div
                key={product.product_category}
                className="space-y-2"
              >

                <div className="flex items-center justify-between gap-3 text-sm">

                  <span className="font-medium text-slate-700">

                    {CATEGORIES[product.product_category] ||
                      product.product_category}

                  </span>

                  <span className="font-semibold text-slate-900">
                    {formatNumber(product.enquiries)}
                  </span>

                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">

                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{
                      width: `${product.enquiries / maxProduct * 100}%`,
                    }}
                  />

                </div>

                <p className="text-xs text-slate-500">

                  {formatNumber(product.unique_customers)}
                  {" unique customers · "}

                  {formatNumber(product.accepted)}
                  {" accepted responses"}

                </p>

              </div>

            ))}

          </div>

          {/* MEDIA BREAKDOWN */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <h3 className="font-bold text-slate-900">
              Accepted Responses by Media Type
            </h3>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">

              <MetricCard
                label="PDF Documents"
                value={formatNumber(media.document)}
                icon={FileText}
                color="bg-red-50 text-red-700"
              />

              <MetricCard
                label="Videos"
                value={formatNumber(media.video)}
                icon={Video}
                color="bg-blue-50 text-blue-700"
              />

              <MetricCard
                label="Images"
                value={formatNumber(media.image)}
                icon={ImageIcon}
                color="bg-violet-50 text-violet-700"
              />

              <MetricCard
                label="Text Responses"
                value={formatNumber(media.text)}
                icon={MessageSquare}
                color="bg-emerald-50 text-emerald-700"
              />

            </div>

            {Number(media.unknown || 0) > 0 && (

              <p className="text-xs text-slate-500">
                Historical responses without a media snapshot:
                {" "}{formatNumber(media.unknown)}
              </p>

            )}

          </div>

          {/* TAGGING ANALYTICS */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <Tag size={18} />
              Automatic Contact Tagging
            </h3>

            <div className="grid gap-3 sm:grid-cols-3">

              <MetricCard
                label="New Tags Applied"
                value={formatNumber(summary.tags_applied)}
                icon={Tag}
                color="bg-emerald-50 text-emerald-700"
              />

              <MetricCard
                label="Tags Already Present"
                value={formatNumber(summary.tags_already_present)}
                icon={CheckCircle}
                color="bg-blue-50 text-blue-700"
              />

              <MetricCard
                label="Tagging Failed"
                value={formatNumber(summary.tagging_failed)}
                icon={AlertCircle}
                color="bg-red-50 text-red-700"
              />

            </div>

            {tagging.map((item) => (

              <div
                key={item.tag_status}
                className="flex justify-between border-b border-slate-100 py-2 text-sm"
              >

                <span className="text-slate-600">
                  {TAG_LABELS[item.tag_status] || item.tag_status}
                </span>

                <span className="font-semibold">
                  {formatNumber(item.total)}
                </span>

              </div>

            ))}

          </div>

          {/* WORKFLOW PERFORMANCE */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <h3 className="font-bold text-slate-900">
              Workflow Performance
            </h3>

            <div className="overflow-x-auto">

              <table className="w-full min-w-[800px] text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-600">

                  <tr>

                    {[
                      "Workflow",
                      "Enquiries",
                      "Customers",
                      "Accepted",
                      "Failed",
                      "Skipped",
                      "Uncertain",
                      "Pending",
                    ].map((heading) => (

                      <th
                        key={heading}
                        className="px-3 py-3"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {workflows.map((item) => (

                    <tr
                      key={`${item.rule_id}-${item.rule_name}`}
                      className="border-t border-slate-100"
                    >

                      <td className="px-3 py-3 font-medium">
                        {item.rule_name}
                      </td>

                      <td className="px-3 py-3">
                        {item.enquiries}
                      </td>

                      <td className="px-3 py-3">
                        {item.unique_customers}
                      </td>

                      <td className="px-3 py-3 font-semibold text-emerald-700">
                        {item.accepted}
                      </td>

                      <td className="px-3 py-3 text-red-700">
                        {item.failed}
                      </td>

                      <td className="px-3 py-3">
                        {item.skipped}
                      </td>

                      <td className="px-3 py-3 text-amber-700">
                        {item.unknown}
                      </td>

                      <td className="px-3 py-3">
                        {item.pending}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {!workflows.length && (

              <p className="p-5 text-center text-sm text-slate-500">
                No workflow activity in the selected period.
              </p>

            )}

          </div>

          {/* RECENT ACTIVITY */}

          <div className="space-y-4 rounded-xl border bg-white p-5">

            <div>

              <h3 className="font-bold text-slate-900">
                Recent Automatic Responses
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Latest 20 response jobs in the selected period.
              </p>

            </div>

            <div className="overflow-x-auto">

              <table className="w-full min-w-[950px] text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-600">

                  <tr>

                    {[
                      "Customer",
                      "Message",
                      "Workflow",
                      "Status",
                      "Contact Tag",
                      "Time",
                    ].map((heading) => (

                      <th
                        key={heading}
                        className="px-3 py-3"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {activity.map((item) => (

                    <tr
                      key={item.id}
                      className="border-t border-slate-100"
                    >

                      <td className="px-3 py-4">

                        <p className="font-semibold">
                          {item.contact_name || "Unknown Customer"}
                        </p>

                        <p className="text-xs text-slate-500">
                          +{item.phone}
                        </p>

                      </td>

                      <td className="max-w-[220px] whitespace-pre-wrap break-words px-3 py-4">
                        {item.customer_message || "—"}
                      </td>

                      <td className="px-3 py-4">
                        {item.rule_name}
                      </td>

                      <td className="px-3 py-4">

                        <span
                          className={
                            "rounded-full px-2.5 py-1 text-xs font-semibold capitalize " +
                            stateColor(item.state)
                          }
                        >
                          {item.state}
                        </span>

                      </td>

                      <td className="px-3 py-4">

                        <p className="break-all text-xs font-medium text-slate-700">
                          {item.contact_tag || "—"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {TAG_LABELS[item.tag_status] ||
                            item.tag_status ||
                            "Not recorded"}
                        </p>

                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-xs text-slate-500">

                        {formatDateTime(item.created_at)}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {!activity.length && (

              <p className="p-5 text-center text-sm text-slate-500">
                No automatic responses in this period.
              </p>

            )}

          </div>

          <p className="text-xs leading-relaxed text-slate-500">
            Accepted means Meta accepted the message request.
            It does not confirm delivery or reading.
            Older jobs may use current workflow names and
            product categories where snapshots are unavailable.
            Salesperson assignment remains manual.
          </p>

        </>

      )}

    </section>
  );
}