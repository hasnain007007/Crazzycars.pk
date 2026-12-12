/**
 * Building blocks for the product editor: a titled card and an on/off row.
 * Cards use the shared admin card style so the editor matches the rest of the admin.
 */
"use client";

import { useId } from "react";

export const editorFieldClass =
  "h-9 w-full rounded-lg border border-[#d4d4d8] bg-white px-3 text-sm text-[#111827] outline-none ring-[#1d6fb8]/25 focus:border-[#1d6fb8] focus:ring-2 disabled:bg-[#f4f4f5] disabled:text-[#71717a]";

export const editorLabelClass = "mb-1 block text-[13px] font-medium text-[#303030]";
export const editorHelpClass = "mt-1 text-xs text-[#616161]";

export function EditorCard({ id, title, subtitle, actions, children, className = "", bodyClassName = "" }) {
  return (
    // scroll-mt keeps a jumped-to card clear of the top bar and the save bar.
    <section id={id} className={`adm-card scroll-mt-[136px] ${className}`}>
      {title ? (
        <div className="adm-card-head">
          <div className="min-w-0">
            <h2 className="adm-card-title">{title}</h2>
            {subtitle ? <p className="adm-card-sub">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={`p-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function SwitchRow({ label, help, checked, onChange, disabled = false }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-[13px] font-medium text-[#303030]">
          {label}
        </label>
        {help ? <p className="mt-0.5 text-xs leading-5 text-[#616161]">{help}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        className="adm-switch mt-0.5"
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}
