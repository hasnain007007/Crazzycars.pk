/**
 * Small Shopify-style popover for the orders list: a trigger button and a panel that
 * closes on outside click, Escape or scrolling. The panel is fixed to the window so
 * table cells (which clip their content) can't cut it off, and it stays on screen.
 */
"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export function OpPopover({ label, children, className = "op-btn op-btn-secondary", align = "left", panelClass = "", title, ariaLabel, width, stopPropagation = false }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const wrap = useRef(null);
  const btn = useRef(null);
  const panel = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!wrap.current?.contains(e.target) && !panel.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onScroll = (e) => {
      if (!panel.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  // Place under the button; flip sideways / upwards when it would leave the window.
  useLayoutEffect(() => {
    if (!open || !btn.current || !panel.current) return;
    const b = btn.current.getBoundingClientRect();
    const p = panel.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = align === "right" ? b.right - p.width : b.left;
    left = Math.max(8, Math.min(left, vw - p.width - 8));
    let top = b.bottom + 4;
    if (top + p.height > vh - 8 && b.top - p.height - 4 > 8) top = b.top - p.height - 4;
    setPos({ left, top });
  }, [open, align]);

  return (
    <div
      className="op-pop"
      ref={wrap}
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
      onKeyDown={stopPropagation ? (e) => e.stopPropagation() : undefined}
    >
      <button
        ref={btn}
        type="button"
        className={className}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={ariaLabel}
        title={title}
        onClick={() => {
          setPos(null);
          setOpen((v) => !v);
        }}
      >
        {label}
      </button>
      {open ? (
        <div
          id={id}
          ref={panel}
          className={`op-pop-panel ${panelClass}`}
          style={{ width, left: pos?.left ?? -9999, top: pos?.top ?? -9999, visibility: pos ? "visible" : "hidden" }}
          role="dialog"
          onClick={(e) => e.stopPropagation()}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      ) : null}
    </div>
  );
}
