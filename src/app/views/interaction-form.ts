import { el } from "../dom";

type Obj = Record<string, unknown>;

export interface FormField {
  key: string;
  label: string;
  hint?: string;
  required: boolean;
  kind: "text" | "number" | "integer" | "boolean" | "choice" | "multi-choice" | "json";
  choices?: { value: unknown; label: string; description?: string }[];
  minItems?: number;
  maxItems?: number;
  initial?: unknown;
}

/** What the reader entered, by key: text, flags, or choice indexes. */
export type FormRaw = Record<string, string | boolean | number | number[]>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function choicesOf(s: Obj): { value: unknown; label: string; description?: string }[] | undefined {
  if (Array.isArray(s.enum)) {
    const names = Array.isArray(s.enumNames) ? s.enumNames : [];
    return s.enum.map((value, i) => ({
      value,
      label: typeof names[i] === "string" ? (names[i] as string) : String(value),
    }));
  }
  const variants = Array.isArray(s.oneOf) ? s.oneOf : Array.isArray(s.anyOf) ? s.anyOf : undefined;
  if (variants?.every((v) => isObj(v) && "const" in v) === true && variants.length > 0) {
    return (variants as Obj[]).map((v) => ({
      value: v.const,
      label: typeof v.title === "string" ? v.title : String(v.const),
      ...(typeof v.description === "string" ? { description: v.description } : {}),
    }));
  }
  return undefined;
}

/** One field per top-level property. Unsupported nested values become a JSON text field. */
export function formFields(schema: Obj): FormField[] {
  const props = isObj(schema.properties) ? schema.properties : {};
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);
  return Object.entries(props).map(([key, raw]) => {
    const s = isObj(raw) ? raw : {};
    const type = Array.isArray(s.type) ? s.type.find((t) => t !== "null") : s.type;
    const choices = choicesOf(s);
    const itemChoices = type === "array" && isObj(s.items) ? choicesOf(s.items) : undefined;
    const kind: FormField["kind"] =
      itemChoices !== undefined
        ? "multi-choice"
        : choices !== undefined
          ? "choice"
          : type === "boolean" || type === "number" || type === "integer"
            ? type
            : type === undefined || type === "string"
              ? "text"
              : "json";
    return {
      key,
      label: typeof s.title === "string" && s.title !== "" ? s.title : key,
      ...(typeof s.description === "string" && s.description !== "" ? { hint: s.description } : {}),
      required: required.has(key),
      kind,
      ...(kind === "multi-choice" ? { choices: itemChoices } : choices === undefined ? {} : { choices }),
      ...(typeof s.minItems === "number" ? { minItems: s.minItems } : {}),
      ...(typeof s.maxItems === "number" ? { maxItems: s.maxItems } : {}),
      ...(s.default === undefined ? {} : { initial: s.default }),
    };
  });
}

/** The values to send, or the first problem a reader can fix. Empty optional fields are left out. */
export function formValues(fields: FormField[], raw: FormRaw): { values: Obj } | { error: string } {
  const values: Obj = {};
  for (const f of fields) {
    const v = raw[f.key];
    if (f.kind === "boolean") {
      values[f.key] = v === true;
      continue;
    }
    if (f.kind === "choice") {
      const choice = typeof v === "number" ? f.choices?.[v] : undefined;
      if (choice !== undefined) values[f.key] = choice.value;
      else if (f.required) return { error: `Choose ${f.label}` };
      continue;
    }
    if (f.kind === "multi-choice") {
      const selected = Array.isArray(v) ? v : [];
      const picked = selected
        .filter((i): i is number => typeof i === "number" && Number.isInteger(i))
        .map((i) => f.choices?.[i]?.value)
        .filter((choice) => choice !== undefined);
      const min = f.minItems ?? (f.required ? 1 : 0);
      if (picked.length < min) return { error: `Choose at least ${min} ${f.label}` };
      if (f.maxItems !== undefined && picked.length > f.maxItems)
        return { error: `Choose no more than ${f.maxItems} ${f.label}` };
      if (picked.length > 0 || f.required || f.minItems !== undefined) values[f.key] = picked;
      continue;
    }
    const text = typeof v === "string" ? v.trim() : "";
    if (text === "") {
      if (f.required) return { error: `${f.label} is required` };
      continue;
    }
    if (f.kind === "number" || f.kind === "integer") {
      const n = Number(text);
      if (!Number.isFinite(n)) return { error: `${f.label} must be a number` };
      if (f.kind === "integer" && !Number.isInteger(n)) return { error: `${f.label} must be a whole number` };
      values[f.key] = n;
    } else if (f.kind === "json") {
      try {
        values[f.key] = JSON.parse(text);
      } catch {
        return { error: `${f.label} must be valid JSON` };
      }
    } else values[f.key] = v;
  }
  return { values };
}

const initialText = (f: FormField): string =>
  f.initial === undefined ? "" : typeof f.initial === "string" ? f.initial : JSON.stringify(f.initial);

/** Short choice lists are pills; longer ones a select. */
const PILL_CHOICES = 6;

/** Draws the fields and reads them back. */
export function renderForm(fields: FormField[]): { node: HTMLElement; read(): FormRaw } {
  const node = el("div", { class: "dock-form" });
  const readers: (() => [string, string | boolean | number | number[]])[] = [];
  for (const f of fields) {
    const caption = el("span", { class: "dock-label", text: f.required ? `${f.label} *` : f.label });
    const hint = f.hint === undefined ? [] : [el("span", { class: "dock-hint-text", text: f.hint })];
    if (f.kind === "boolean") {
      const box = el("input", { type: "checkbox", class: "switch" });
      box.checked = f.initial === true;
      node.append(el("label", { class: "dock-field dock-toggle" }, box, caption, ...hint));
      readers.push(() => [f.key, box.checked]);
      continue;
    }
    if (f.kind === "choice") {
      const choices = f.choices ?? [];
      let picked = choices.findIndex((c) => f.initial !== undefined && c.value === f.initial);
      if (choices.length <= PILL_CHOICES) {
        const pills = choices.map((c, i) => {
          const b = el("button", { type: "button", "aria-pressed": String(i === picked), text: c.label });
          b.addEventListener("click", () => {
            picked = i;
            for (const [j, p] of pills.entries()) p.setAttribute("aria-pressed", String(j === picked));
          });
          return b;
        });
        node.append(
          el("div", { class: "dock-field" }, caption, el("div", { class: "dock-pills" }, ...pills), ...hint),
        );
        readers.push(() => [f.key, picked]);
      } else {
        const select = el(
          "select",
          {},
          el("option", { value: "-1", text: "Choose…" }),
          ...choices.map((c, i) => el("option", { value: String(i), text: c.label })),
        );
        select.value = String(picked);
        node.append(el("label", { class: "dock-field" }, caption, select, ...hint));
        readers.push(() => [f.key, Number(select.value)]);
      }
      continue;
    }
    if (f.kind === "multi-choice") {
      const initial = Array.isArray(f.initial) ? f.initial : [];
      const selected = new Set(
        (f.choices ?? []).flatMap((choice, i) => (initial.includes(choice.value) ? [i] : [])),
      );
      const options = (f.choices ?? []).map((choice, i) => {
        const box = el("input", { type: "checkbox" });
        box.checked = selected.has(i);
        box.addEventListener("change", () => {
          if (box.checked) selected.add(i);
          else selected.delete(i);
        });
        return el(
          "label",
          { class: "dock-toggle dock-multi-option" },
          box,
          el(
            "span",
            {},
            el("span", { text: choice.label }),
            ...(choice.description === undefined
              ? []
              : [el("span", { class: "dock-hint-text", text: choice.description })]),
          ),
        );
      });
      node.append(
        el("div", { class: "dock-field" }, caption, el("div", { class: "dock-multi" }, ...options), ...hint),
      );
      readers.push(() => [f.key, [...selected].sort((a, b) => a - b)]);
      continue;
    }
    const input =
      f.kind === "json"
        ? el("textarea", { rows: "3", spellcheck: "false" })
        : el("input", {
            type: f.kind === "text" ? "text" : "number",
            ...(f.kind === "integer" ? { step: "1" } : {}),
          });
    input.value = initialText(f);
    node.append(el("label", { class: "dock-field" }, caption, input, ...hint));
    readers.push(() => [f.key, input.value]);
  }
  return { node, read: () => Object.fromEntries(readers.map((r) => r())) };
}
