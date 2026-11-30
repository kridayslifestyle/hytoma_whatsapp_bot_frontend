
import { useEffect, useState } from "react";

import { apiRequest } from "./api";

import {
  TemplatePreview,
} from "./campaigns/CampaignManager";


const MAX_FILE = 4 * 1024 * 1024;

const input =
  "w-full rounded-lg border border-slate-300 " +
  "bg-white px-3 py-2";


export function mediaKind(template) {
  const format = template?.components?.find(
    (c) => c.type === "HEADER"
  )?.format;

  return ["IMAGE", "VIDEO"].includes(format)
    ? format
    : null;
}


export function variableFields(template) {
  const fields = [];

  function add(text, prefix) {
    const matches = [
      ...(text || "").matchAll(
        /\{\{\s*([1-9][0-9]*)\s*\}\}/g
      ),
    ];

    [
      ...new Set(matches.map((m) => Number(m[1]))),
    ]
      .sort((a, b) => a - b)
      .forEach((n) => {
        fields.push(prefix + ":" + n);
      });
  }

  for (const c of template?.components || []) {

    if (
      c.type === "HEADER" &&
      c.format === "TEXT"
    ) {
      add(c.text, "header");
    }

    if (c.type === "BODY") {
      add(c.text, "body");
    }

    if (c.type === "BUTTONS") {

      (c.buttons || []).forEach((button, i) => {

        if (button.type === "URL") {
          add(button.url, "url:" + i);
        }

      });
    }
  }

  return fields;
}


export function supportedTemplate(template) {

  return (template.components || []).every((c) => {

    if (c.type === "HEADER") {
      return [
        "TEXT",
        "IMAGE",
        "VIDEO",
      ].includes(c.format);
    }

    if (c.type === "BUTTONS") {

      return (c.buttons || []).every((button) =>
        [
          "URL",
          "PHONE_NUMBER",
          "QUICK_REPLY",
        ].includes(button.type)
      );
    }

    return ["BODY", "FOOTER"].includes(c.type);

  });
}


function validFile(file, kind) {

  return (
    file &&
    file.size > 0 &&
    file.size <= MAX_FILE &&
    (
      kind === "IMAGE"
        ? ["image/jpeg", "image/png"].includes(file.type)
        : kind === "VIDEO" && file.type === "video/mp4"
    )
  );
}


export async function prepareAutomationSteps(
  steps,
  templates
) {

  const configured = steps.map((step, i) => {

    const template = templates.find(
      (t) =>
        String(t.id) === String(step.template_id)
    );

    if (!template) {
      throw new Error(
        "Select a template for follow-up " + (i + 1)
      );
    }

    const values = Object.fromEntries(
      variableFields(template).map((key) => [
        key,
        (step.values?.[key] || "").trim(),
      ])
    );

    if (
      Object.values(values).some(
        (v) =>
          !v ||
          v.length > 500 ||
          /[\u0000-\u001f]/.test(v)
      )
    ) {
      throw new Error(
        "Complete all variables in follow-up " +
          (i + 1)
      );
    }

    const kind = mediaKind(template);

    if (
      kind &&
      !validFile(step.media_file, kind)
    ) {
      throw new Error(
        "Select valid media for follow-up " +
          (i + 1)
      );
    }

    return {
      step,
      values,
      kind,
    };
  });

  const result = [];

  for (const { step, values, kind } of configured) {

    let media_asset_id = null;

    if (kind) {

      const form = new FormData();

      form.append(
        "file",
        step.media_file
      );

      const saved = await apiRequest(
        "/admin/automations/media",
        {
          method: "POST",
          body: form,
        }
      );

      media_asset_id = saved.asset_id;
    }

    result.push({
      template_id: String(step.template_id),
      condition: step.condition,
      delay_minutes: step.delay_minutes,
      values,
      media_asset_id,
    });
  }

  return result;
}


export default function AutomationStepContent({
  template,
  step,
  onChange,
  disabled,
}) {

  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const kind = mediaKind(template);

  const file = step.media_file;


  useEffect(() => {

    setUrl("");
    setError("");

    if (!file) return;

    const next = URL.createObjectURL(file);

    setUrl(next);

    return () => {
      URL.revokeObjectURL(next);
    };

  }, [file, template?.id]);


  if (!template) return null;


  function replace(text, prefix) {

    return (text || "").replace(
      /\{\{\s*([1-9][0-9]*)\s*\}\}/g,
      (match, n) =>
        step.values?.[prefix + ":" + n] || match
    );
  }


  const preview = {
    ...template,

    components: (template.components || []).map(
      (c) =>
        c.type === "BODY"
          ? {
              ...c,
              text: replace(c.text, "body"),
            }
          : c.type === "HEADER" &&
              c.format === "TEXT"
            ? {
                ...c,
                text: replace(c.text, "header"),
              }
            : c
    ),
  };


  return (
    <div className="grid gap-5 lg:grid-cols-2">

      <div className="space-y-4">

        {kind && (
          <label className="block text-sm">

            <span className="font-medium">
              Upload {kind === "IMAGE" ? "image" : "video"}
            </span>

            <input
              key={template.id}
              type="file"
              className={input + " mt-2"}
              disabled={disabled}

              accept={
                kind === "IMAGE"
                  ? "image/jpeg,image/png"
                  : "video/mp4"
              }

              onChange={(e) => {

                const next =
                  e.target.files?.[0] || null;

                if (
                  next &&
                  !validFile(next, kind)
                ) {

                  e.target.value = "";

                  onChange("media_file", null);

                  setError(
                    "Choose the correct file type, up to 4 MB."
                  );

                  return;
                }

                setError("");

                onChange("media_file", next);
              }}
            />

            <p className="mt-2 text-xs text-slate-500">
              Maximum file size: 4 MB.
              Media is saved when the workflow is activated.
            </p>

          </label>
        )}

        {file && (
          <div className="rounded-lg bg-emerald-50 p-3">
            <p className="text-sm font-medium text-emerald-700">
              {file.name}
            </p>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}


        {variableFields(template).map((field) => (

          <label
            key={field}
            className="block text-sm"
          >

            <span className="font-medium">
              Variable {field}
            </span>

            <input
              className={input + " mt-2"}
              required
              maxLength={500}
              disabled={disabled}

              value={
                step.values?.[field] || ""
              }

              onChange={(e) =>
                onChange("values", {
                  ...step.values,
                  [field]: e.target.value,
                })
              }
            />

          </label>

        ))}

        <p className="text-xs text-slate-500">
          Template variable values are shared by
          all recipients in this follow-up.
        </p>

      </div>

      <div className="space-y-3">

        <h4 className="text-center text-sm font-semibold">
          Message Preview
        </h4>

        <TemplatePreview
          template={preview}
          mediaUrl={url}
          mediaFilename={file?.name}
        />

      </div>

    </div>
  );
}
