import { answerQuestion, ApiError, type QuestionAnswer } from "../api";
import { el } from "../dom";
import type { Part } from "../types";

export const QUESTION_KIND = "valet-opencode/question@1";

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

type AnswerValue = string | string[] | number | boolean;
type Control = { node: HTMLElement; read(): AnswerValue | undefined };

function options(spec: Record<string, unknown>): { label: string; value: string; hint?: string }[] | null {
  const variants = spec.oneOf ?? spec.anyOf ?? spec.enum;
  if (!Array.isArray(variants)) return null;
  return variants.map((item) => {
    if (typeof item === "string") return { label: item, value: item };
    if (!record(item) || typeof item.const !== "string") throw Error("Unsupported question option");
    return {
      label: typeof item.title === "string" ? item.title : item.const,
      value: item.const,
      ...(typeof item.description === "string" ? { hint: item.description } : {}),
    };
  });
}

function control(key: string, spec: Record<string, unknown>, required: boolean, name: string): Control {
  const title = typeof spec.title === "string" ? spec.title : key;
  const node = el("fieldset", { class: "question-field" }, el("legend", { text: title }));
  if (typeof spec.description === "string" && spec.description !== title)
    node.append(el("p", { text: spec.description }));
  const multi = spec.type === "array";
  const choices = options(multi && record(spec.items) ? spec.items : spec);
  if (choices !== null) {
    const inputs = choices.map((choice) => {
      const input = el("input", { type: multi ? "checkbox" : "radio", name, value: choice.value });
      input.checked =
        multi && Array.isArray(spec.default)
          ? spec.default.includes(choice.value)
          : choice.value === spec.default;
      const label = el("label", { class: "question-option" }, input, el("span", { text: choice.label }));
      if (choice.hint) label.append(el("small", { text: choice.hint }));
      node.append(label);
      return input;
    });
    if (!required && !multi) {
      const clear = el("button", { type: "button", text: "Clear selection" });
      clear.hidden = !inputs.some((input) => input.checked);
      node.addEventListener("change", () => {
        clear.hidden = false;
      });
      clear.addEventListener("click", () => {
        for (const input of inputs) input.checked = false;
        clear.hidden = true;
      });
      node.append(clear);
    }
    return {
      node,
      read() {
        const selected = inputs.filter((input) => input.checked).map((input) => input.value);
        if (!selected.length && !required) return undefined;
        if (multi) {
          const min = typeof spec.minItems === "number" ? spec.minItems : 0;
          if (selected.length < min) throw Error(`Choose at least ${min} for ${title}.`);
          if (typeof spec.maxItems === "number" && selected.length > spec.maxItems)
            throw Error(`Choose at most ${spec.maxItems} for ${title}.`);
          return selected;
        }
        if (!selected.length) throw Error(`Choose an answer for ${title}.`);
        return selected[0];
      },
    };
  }
  if (spec.type === "boolean") {
    const input = el(
      "select",
      { "aria-label": title },
      el("option", { value: "", text: "Choose…" }),
      el("option", { value: "true", text: "Yes" }),
      el("option", { value: "false", text: "No" }),
    );
    input.required = required;
    if (typeof spec.default === "boolean") input.value = String(spec.default);
    node.append(input);
    return { node, read: () => (input.value === "" ? undefined : input.value === "true") };
  }
  const numeric = spec.type === "integer" || spec.type === "number";
  if (!numeric && spec.type !== "string") throw Error("Unsupported question field");
  const input = el("input", {
    type: numeric ? "number" : spec.format === "email" ? "email" : "text",
    "aria-label": title,
  });
  input.required = required;
  if (numeric) {
    input.step = spec.type === "integer" ? "1" : "any";
    if (typeof spec.minimum === "number") input.min = String(spec.minimum);
    if (typeof spec.maximum === "number") input.max = String(spec.maximum);
  } else {
    if (typeof spec.minLength === "number") input.minLength = spec.minLength;
    if (typeof spec.maxLength === "number") input.maxLength = spec.maxLength;
  }
  if (typeof spec.default === "string" || typeof spec.default === "number")
    input.value = String(spec.default);
  node.append(input);
  return { node, read: () => (input.value === "" ? undefined : numeric ? input.valueAsNumber : input.value) };
}

export function questionPart(part: Part, sessionId: string, submit = answerQuestion): HTMLElement | null {
  const d = part.data;
  if (d.type !== "custom" || d.kind !== QUESTION_KIND || !record(d.data)) return null;
  const { requestId, message, status, requestedSchema } = d.data;
  if (typeof requestId !== "string" || typeof message !== "string") return null;
  const id = requestId;
  const inactive = part.status === "interrupted" || part.status === "error" ? "expired" : status;
  if (inactive !== "pending") {
    const result = inactive === "answered" ? "Answered" : inactive === "cancelled" ? "Cancelled" : "Expired";
    return el(
      "section",
      { class: "question-card" },
      el("strong", { text: message }),
      el("div", { text: result }),
    );
  }
  if (!record(requestedSchema) || !record(requestedSchema.properties)) return null;
  const form = el("form", { class: "question-card", "data-question-id": requestId, "data-part-id": part.id });
  if (message) form.append(el("strong", { text: message }));
  const controls: [string, Control][] = [];
  let supported = true;
  try {
    for (const [key, field] of Object.entries(requestedSchema.properties)) {
      if (!record(field)) throw Error("Unsupported question field");
      const item = control(
        key,
        field,
        Array.isArray(requestedSchema.required) && requestedSchema.required.includes(key),
        `field-${controls.length}`,
      );
      controls.push([key, item]);
      form.append(item.node);
    }
  } catch {
    supported = false;
  }
  const feedback = el("div", { class: "question-feedback", role: "status" });
  const actions = el("fieldset", { class: "question-actions" });
  if (supported) actions.append(el("button", { type: "submit", text: "Send answer" }));
  else feedback.textContent = "This question includes an unsupported field.";
  const cancel = el("button", { type: "button", text: "Cancel" });
  actions.append(cancel);
  form.append(feedback, actions);
  let busy = false;
  async function send(reply: QuestionAnswer) {
    if (busy) return;
    busy = true;
    actions.disabled = true;
    for (const [, field] of controls) field.node.setAttribute("disabled", "");
    try {
      await submit(sessionId, id, reply);
      feedback.textContent = reply.action === "cancel" ? "Cancelled" : "Answered";
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 410)) {
        feedback.textContent = "This question is no longer waiting for an answer.";
        return;
      }
      feedback.textContent = error instanceof Error ? error.message : "Could not send the answer.";
      busy = false;
      actions.disabled = false;
      for (const [, field] of controls) field.node.removeAttribute("disabled");
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy || !supported) return;
    try {
      const entries = controls
        .map(([key, field]) => [key, field.read()] as const)
        .filter((entry): entry is readonly [string, AnswerValue] => entry[1] !== undefined);
      void send({ action: "accept", content: Object.fromEntries(entries) });
    } catch (error) {
      feedback.textContent = error instanceof Error ? error.message : "Check your answer.";
    }
  });
  cancel.addEventListener("click", () => void send({ action: "cancel" }));
  return form;
}
