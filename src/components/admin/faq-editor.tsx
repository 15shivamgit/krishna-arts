"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { fieldAria, fieldId } from "@/components/admin/field";
import type { FieldErrors } from "@/components/admin/form-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// Settings > FAQ: questions and answers in English and Hindi, in the order shown on the site
// (home page shows the first 6). Errors arrive as "faq.items.2.answer.en" style paths.

export interface FaqDraft {
  question: { en: string; hi: string };
  answer: { en: string; hi: string };
}

const EMPTY: FaqDraft = { question: { en: "", hi: "" }, answer: { en: "", hi: "" } };

export function FaqEditor({
  name,
  items,
  onChange,
  errors,
  max,
}: {
  name: string;
  items: FaqDraft[];
  onChange: (items: FaqDraft[]) => void;
  errors: FieldErrors;
  max: number;
}) {
  function update(index: number, part: "question" | "answer", language: "en" | "hi", text: string) {
    onChange(
      items.map((item, i) =>
        i === index ? { ...item, [part]: { ...item[part], [language]: text } } : item,
      ),
    );
  }

  function move(index: number, step: -1 | 1) {
    const next = [...items];
    const target = index + step;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  }

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="rounded-btn border border-dashed border-border p-4 text-sm text-muted-foreground">
          No questions yet. The FAQ section is hidden on the website until you add one.
        </p>
      ) : null}
      {items.map((item, index) => (
        <div key={index} className="space-y-3 rounded-card border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              Question {index + 1}
              {index < 6 ? (
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  (also on the home page)
                </span>
              ) : null}
            </p>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Move question ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Move question ${index + 1} down`}
                disabled={index === items.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={`Remove question ${index + 1}`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
          {(["question", "answer"] as const).map((part) => (
            <div key={part} className="grid gap-3 md:grid-cols-2">
              {(["en", "hi"] as const).map((language) => {
                const path = `${name}.${index}.${part}.${language}`;
                const label = `${part === "question" ? "Question" : "Answer"} (${language === "en" ? "English" : "Hindi, optional"})`;
                const Control = part === "answer" ? Textarea : Input;
                return (
                  <div key={language} className="space-y-1" data-field={path}>
                    <label htmlFor={fieldId(path)} className="text-sm font-medium">
                      {label}
                    </label>
                    <Control
                      {...fieldAria(path, errors[path])}
                      value={item[part][language]}
                      onChange={(
                        event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>,
                      ) => update(index, part, language, event.target.value)}
                      maxLength={part === "question" ? 200 : 1500}
                      rows={part === "answer" ? 4 : undefined}
                      lang={language === "hi" ? "hi" : undefined}
                    />
                    {errors[path] ? (
                      <p
                        id={`${fieldId(path)}-error`}
                        role="alert"
                        className="text-sm text-destructive"
                      >
                        {errors[path]}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ))}
      {items.length < max ? (
        <Button type="button" variant="outline" onClick={() => onChange([...items, EMPTY])}>
          <Plus className="size-4" aria-hidden />
          Add question
        </Button>
      ) : null}
      {errors[name] ? (
        <p role="alert" className="text-sm text-destructive">
          {errors[name]}
        </p>
      ) : null}
    </div>
  );
}
