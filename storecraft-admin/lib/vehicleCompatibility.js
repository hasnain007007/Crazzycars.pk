export const FITMENT_TYPES = ["universal", "specific", "semi-universal"];

export const BODY_STYLES = ["All", "Sedan", "SUV", "Hatchback", "Pickup", "Van", "Crossover"];

export const CAR_TYPE_OPTIONS = [
  { id: "sedans", label: "Sedans" },
  { id: "suvs", label: "SUVs" },
  { id: "hatchbacks", label: "Hatchbacks" },
  { id: "pickups", label: "Pickups" },
  { id: "vans", label: "Vans" },
  { id: "crossovers", label: "Crossovers" },
];

const CURRENT_YEAR = new Date().getFullYear();

export function emptyVehicleCompatibility() {
  return {
    fitmentType: "universal",
    universalNote: "Fits all car makes and models",
    vehicles: [],
    categories: [],
  };
}

function normalizeVehicleRow(raw) {
  const v = raw && typeof raw === "object" ? raw : {};
  const bodyStyle = BODY_STYLES.includes(v.bodyStyle) ? v.bodyStyle : "All";
  const yearFrom = v.yearFrom != null && v.yearFrom !== "" ? Number(v.yearFrom) : null;
  const yearTo = v.yearTo != null && v.yearTo !== "" ? Number(v.yearTo) : CURRENT_YEAR;
  const generationId =
    v.generationId != null && v.generationId !== "" ? String(v.generationId) : null;
  return {
    _rowId: v._rowId || `row-${Math.random().toString(36).slice(2, 9)}`,
    make: String(v.make || "").trim(),
    model: String(v.model || "").trim(),
    generationId,
    generationLabel: String(v.generationLabel || "").trim(),
    yearFrom: Number.isFinite(yearFrom) ? yearFrom : null,
    yearTo: Number.isFinite(yearTo) ? yearTo : CURRENT_YEAR,
    bodyStyle,
    notes: String(v.notes || "").trim(),
  };
}

export function normalizeVehicleCompatibility(raw) {
  if (!raw || typeof raw !== "object") {
    return emptyVehicleCompatibility();
  }
  const fitmentType = FITMENT_TYPES.includes(raw.fitmentType) ? raw.fitmentType : "universal";
  const vehicles = Array.isArray(raw.vehicles)
    ? raw.vehicles.map(normalizeVehicleRow)
    : [];
  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean)
    : [];
  return {
    fitmentType,
    universalNote:
      String(raw.universalNote || "").trim() || "Fits all car makes and models",
    vehicles,
    categories,
  };
}

function vehiclesFromLinkedRefs(product) {
  const linked = Array.isArray(product?.compatibleVehicles)
    ? product.compatibleVehicles.filter((v) => v && typeof v === "object" && (v.make || v.model))
    : [];
  return linked.map((v) =>
    normalizeVehicleRow({
      make: v.make,
      model: v.model,
      generationId: v.generationId || null,
      generationLabel: v.generationLabel || v.generation || "",
      yearFrom: v.yearFrom,
      yearTo: v.yearTo ?? CURRENT_YEAR,
      bodyStyle: v.bodyType || "All",
      notes: v.displayName || v.generation || "",
    })
  );
}

function vehiclesFromLegacyCars(product) {
  const legacy = Array.isArray(product?.compatibleCars) ? product.compatibleCars : [];
  return legacy
    .filter((c) => c && (c.make || c.model))
    .map((c) =>
      normalizeVehicleRow({
        make: c.make,
        model: c.model,
        generationId: c.generationId || null,
        generationLabel: c.generationLabel || c.generation || "",
        yearFrom: c.yearFrom,
        yearTo: c.yearTo ?? CURRENT_YEAR,
        bodyStyle: "All",
        notes: c.generation || "",
      })
    );
}

/**
 * Map stored product → editor form (supports legacy isUniversal / compatibleCars / Vehicle refs).
 * Prefer embedded vehicleCompatibility.vehicles; fall back to populated compatibleVehicles /
 * compatibleCars when the embedded list is empty (common for CSV/seed imports).
 */
export function vehicleCompatibilityFromProduct(product) {
  if (product?.isUniversal) {
    return {
      ...emptyVehicleCompatibility(),
      fitmentType: "universal",
    };
  }

  const vc = product?.vehicleCompatibility;
  const vcVehicles = Array.isArray(vc?.vehicles) ? vc.vehicles.filter((v) => v?.make || v?.model) : [];
  if (vcVehicles.length > 0) {
    return normalizeVehicleCompatibility({
      ...vc,
      fitmentType:
        vc?.fitmentType && FITMENT_TYPES.includes(vc.fitmentType) && vc.fitmentType !== "universal"
          ? vc.fitmentType
          : "specific",
      vehicles: vcVehicles,
    });
  }

  const linkedRows = vehiclesFromLinkedRefs(product);
  if (linkedRows.length) {
    return {
      fitmentType: "specific",
      universalNote: String(vc?.universalNote || "").trim() || "Fits all car makes and models",
      vehicles: linkedRows,
      categories: Array.isArray(vc?.categories) ? vc.categories : [],
    };
  }

  const legacyRows = vehiclesFromLegacyCars(product);
  if (legacyRows.length) {
    return {
      fitmentType: "specific",
      universalNote: String(vc?.universalNote || "").trim() || "Fits all car makes and models",
      vehicles: legacyRows,
      categories: Array.isArray(vc?.categories) ? vc.categories : [],
    };
  }

  // Keep semi-universal note/categories even with zero vehicle rows.
  if (vc?.fitmentType === "semi-universal") {
    return normalizeVehicleCompatibility(vc);
  }

  // ObjectId refs exist but were not populated — keep Specific (GET should populate).
  if (Array.isArray(product?.compatibleVehicles) && product.compatibleVehicles.length > 0) {
    return {
      fitmentType: "specific",
      universalNote: String(vc?.universalNote || "").trim() || "Fits all car makes and models",
      vehicles: [],
      categories: Array.isArray(vc?.categories) ? vc.categories : [],
    };
  }

  if (vc?.fitmentType === "universal") {
    return normalizeVehicleCompatibility(vc);
  }

  // Stale "specific" with no vehicles and no Vehicle refs → Universal
  return emptyVehicleCompatibility();
}

export function stripVehicleRowIds(vehicles) {
  return (vehicles || []).map(({ _rowId, ...rest }) => ({
    make: rest.make,
    model: rest.model,
    generationId: rest.generationId || null,
    generationLabel: rest.generationLabel || "",
    yearFrom: rest.yearFrom,
    yearTo: rest.yearTo,
    bodyStyle: rest.bodyStyle || "All",
    notes: rest.notes || "",
  }));
}

/** Persist vehicleCompatibility and sync legacy fields for existing queries. */
export function buildVehicleCompatibilityPayload(formVc) {
  const cleanedVehicles = stripVehicleRowIds(formVc?.vehicles).filter((v) => v.make || v.model);
  const vehicleCompatibility = normalizeVehicleCompatibility({
    ...formVc,
    vehicles: cleanedVehicles,
  });
  // Persist without editor-only draft/empty rows or ephemeral _rowId
  vehicleCompatibility.vehicles = cleanedVehicles;
  const isUniversal = vehicleCompatibility.fitmentType === "universal";
  const compatibleCars =
    vehicleCompatibility.fitmentType === "specific" ||
    vehicleCompatibility.fitmentType === "semi-universal"
      ? vehicleCompatibility.vehicles.map((v) => ({
          make: v.make,
          model: v.model,
          /** Legacy display string — do not copy from notes. */
          generation: v.generationLabel || "",
          generationId: v.generationId || null,
          generationLabel: v.generationLabel || "",
          yearFrom: v.yearFrom,
          yearTo: v.yearTo,
        }))
      : [];
  return { vehicleCompatibility, isUniversal, compatibleCars };
}

export function getFitmentBadge(product) {
  const vc = vehicleCompatibilityFromProduct(product);
  if (vc.fitmentType === "universal") {
    return { icon: "🌐", label: "Universal", className: "bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200" };
  }
  if (vc.fitmentType === "semi-universal") {
    return { icon: "⚡", label: "Semi", className: "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" };
  }
  const n = vc.vehicles.length;
  return {
    icon: "🚗",
    label: n ? `${n} vehicles` : "Specific",
    className: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
  };
}

function rowMatchesVehicle(row, make, model, year) {
  const mk = String(make || "").trim();
  const md = String(model || "").trim();
  const y = year != null && year !== "" ? Number(year) : null;

  const rowMake = String(row.make || "").trim();
  const rowModel = String(row.model || "").trim();
  if (rowMake && rowMake !== "All Makes" && mk && rowMake.toLowerCase() !== mk.toLowerCase()) {
    return false;
  }
  if (rowModel && rowModel !== "All Models" && md && rowModel.toLowerCase() !== md.toLowerCase()) {
    return false;
  }
  if (y != null && Number.isFinite(y)) {
    const from = Number(row.yearFrom) || 1990;
    const to = Number(row.yearTo) || CURRENT_YEAR;
    if (y < from || y > to) return false;
  }
  return Boolean(rowMake || rowModel);
}

export function productMatchesVehicle(product, make, model, year) {
  const vc = vehicleCompatibilityFromProduct(product);
  if (vc.fitmentType === "universal") return true;

  const hasVehicleFilter = Boolean(String(make || "").trim() || String(model || "").trim());
  if (!hasVehicleFilter && (year == null || year === "")) {
    return vc.fitmentType === "universal";
  }

  if (vc.fitmentType === "specific") {
    if (!vc.vehicles.length) return false;
    return vc.vehicles.some((row) => rowMatchesVehicle(row, make, model, year));
  }

  if (vc.fitmentType === "semi-universal") {
    if (!vc.vehicles.length) return true;
    return !vc.vehicles.some((row) => rowMatchesVehicle(row, make, model, year));
  }

  return true;
}

export function vehiclesToCsv(vehicles) {
  const header = "make,model,yearFrom,yearTo,bodyStyle,notes";
  const lines = (vehicles || []).map((v) =>
    [
      v.make || "",
      v.model || "",
      v.yearFrom ?? "",
      v.yearTo ?? "",
      v.bodyStyle || "All",
      (v.notes || "").replace(/"/g, '""'),
    ]
      .map((cell) => `"${String(cell)}"`)
      .join(",")
  );
  return [header, ...lines].join("\n");
}

export function vehiclesFromCsv(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];
  const start = lines[0].toLowerCase().includes("make") ? 1 : 0;
  const rows = [];
  for (let i = start; i < lines.length; i++) {
    const parts = lines[i].split(",").map((p) => p.replace(/^"|"$/g, "").trim());
    if (!parts[0] && !parts[1]) continue;
    rows.push(
      normalizeVehicleRow({
        make: parts[0],
        model: parts[1],
        yearFrom: parts[2],
        yearTo: parts[3],
        bodyStyle: parts[4] || "All",
        notes: parts[5] || "",
      })
    );
  }
  return rows;
}
