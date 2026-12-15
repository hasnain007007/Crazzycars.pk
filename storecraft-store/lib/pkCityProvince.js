/** Province for the cities most orders come from, so the shopper does not have to pick it. */
const CITIES = {
  Punjab:
    "lahore faisalabad rawalpindi gujranwala multan sialkot bahawalpur sargodha sahiwal gujrat sheikhupura jhelum kasur okara chiniot jhang khanewal hafizabad narowal attock chakwal mianwali vehari pakpattan layyah bhakkar khushab lodhran muzaffargarh bahawalnagar kharian wazirabad daska muridke burewala taxila|wah cantt|wah|dera ghazi khan|dg khan|rahim yar khan|mandi bahauddin|toba tek singh|nankana sahib|kot addu|lala musa|lalamusa|sadiqabad",
  Sindh: "karachi hyderabad sukkur larkana nawabshah mirpurkhas jacobabad shikarpur khairpur dadu badin thatta kotri|mirpur khas|tando adam|tando allahyar",
  KPK: "peshawar mardan abbottabad swabi kohat bannu nowshera mansehra haripur charsadda mingora swat chitral|dera ismail khan|di khan",
  Balochistan: "quetta gwadar khuzdar turbat hub chaman sibi zhob",
  "Gilgit-Baltistan": "gilgit skardu hunza chilas",
  AJK: "muzaffarabad mirpur kotli bhimber rawalakot bagh",
  Islamabad: "islamabad",
};

const BY_CITY = new Map();
for (const [province, text] of Object.entries(CITIES)) {
  const [singles, ...phrases] = text.split("|");
  for (const city of [...singles.split(" "), ...phrases]) BY_CITY.set(city, province);
}

/** "" when the city is not one we are sure about. */
export function provinceForCity(city) {
  const key = String(city || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ city$/, "");
  return BY_CITY.get(key) || "";
}
