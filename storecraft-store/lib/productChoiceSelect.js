/**
 * What a product card needs before it may add to the cart with one tap: does the product have a
 * colour or size to choose, and how may it be paid. Leave these out of a card query and a product
 * with choices goes into the cart with none picked (serializeStoreProductSummary: requiresOptions).
 */
export const PRODUCT_CHOICE_SELECT =
  "simpleVariations.enabled simpleVariations.tags variationCombinations._id variations.options variationTypes variants._id codEligible codEnabled isBulky advancePercentRequired";
