/**
 * Save-time fitment cleanup: a row whose model holds a generation code ("E140",
 * "Reborn", "7th Gen") gets the Car Catalog model name back, with the code kept as
 * the generation label; a row with no generation link gets one when exactly one
 * catalog generation fits. Rows the catalog cannot place exactly are saved unchanged.
 */
import CarCatalog from "@/lib/models/CarCatalog.model";
import { catalogModelsByMake, normalizeFitmentModel } from "@/lib/fitmentModelNormalize";
import { resolveGenerationFromRow } from "@/lib/fitmentGeneration";

export async function normalizeFitmentVehiclesForSave(vc) {
  const vehicles = Array.isArray(vc?.vehicles) ? vc.vehicles : [];
  if (!vehicles.length) return vc;
  const makes = await CarCatalog.find({}).select("name models").lean();
  const byMake = catalogModelsByMake(makes);
  return { ...vc, vehicles: vehicles.map((row) => normalizeFitmentRow(row, byMake)) };
}

/**
 * One row: (1) put the catalog model name back when the model holds a generation code,
 * (2) link the Car Catalog generation when the row has none and exactly one generation
 * fits its model + years. Ambiguous rows stay unlinked (never default to the first).
 */
export function normalizeFitmentRow(row, byMake) {
  const models = byMake.get(String(row?.make || "").trim().toLowerCase()) || [];
  let next = row;
  const res = normalizeFitmentModel(row, models);
  if (res.changed) {
    next = {
      ...row,
      model: res.model,
      generationLabel: row.generationLabel || res.generation,
      generationId: row.generationId || res.generationId,
    };
  }
  if (!next?.generationId && next?.make && next?.model) {
    const active = models.filter((e) => e && e.isActive !== false);
    const hit = resolveGenerationFromRow(next, active);
    if (!hit.unmatched && hit.generationId) {
      next = {
        ...next,
        generationId: hit.generationId,
        // Keep a descriptive label the owner typed ("Local facelift"); fill only when empty.
        generationLabel: String(next.generationLabel || "").trim() || hit.generationLabel,
      };
    }
  }
  return next;
}
