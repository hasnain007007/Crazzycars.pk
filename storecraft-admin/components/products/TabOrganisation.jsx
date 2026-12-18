"use client";

import { TagInput } from "@/components/ui/TagInput";
import { CategoryPicker } from "./TabBasicInfo";
import { editorFieldClass, editorLabelClass } from "./EditorCard";

export function TabOrganisation({ form, setForm, categories }) {
  return (
    <div className="space-y-4">
      <div>
        <span className={editorLabelClass}>Categories</span>
        <CategoryPicker
          options={categories}
          value={form.categories}
          onChange={(v) => setForm((f) => ({ ...f, categories: v }))}
        />
      </div>
      <div>
        <label htmlFor="p-type" className={editorLabelClass}>
          Product type
        </label>
        <input
          id="p-type"
          type="text"
          value={form.productType ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, productType: e.target.value }))}
          placeholder="e.g. Seat Covers"
          className={editorFieldClass}
        />
      </div>
      <div>
        <label htmlFor="p-vendor" className={editorLabelClass}>
          Brand
        </label>
        <input
          id="p-vendor"
          type="text"
          value={form.vendor ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
          placeholder="e.g. OEM Style"
          className={editorFieldClass}
        />
      </div>
      <div>
        <label htmlFor="p-genuine-brand" className={editorLabelClass}>
          Genuine manufacturer brand
        </label>
        <input
          id="p-genuine-brand"
          type="text"
          value={form.genuineBrand ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, genuineBrand: e.target.value }))}
          placeholder="Leave empty unless it is a genuine branded part (e.g. Osram)"
          className={editorFieldClass}
        />
        <p className="mt-1 text-xs text-gray-500">Google sees this as the brand. Empty means CrazzyCars.pk.</p>
      </div>
      <div>
        <span className={editorLabelClass}>Collections</span>
        <TagInput
          value={Array.isArray(form.collections) ? form.collections : []}
          onChange={(tags) => setForm((f) => ({ ...f, collections: tags }))}
          placeholder="e.g. Leather, Universal Fit"
        />
      </div>
      <div>
        <span className={editorLabelClass}>Tags</span>
        <TagInput
          value={Array.isArray(form.tags) ? form.tags : []}
          onChange={(tags) => setForm((f) => ({ ...f, tags }))}
          placeholder="e.g. seat covers, floor mats"
        />
      </div>
    </div>
  );
}
