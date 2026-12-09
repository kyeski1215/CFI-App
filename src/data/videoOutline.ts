// The video course outline on the Resources page: for each rating, the sections and topics a student
// needs, each with a slot for a YouTube video. Videos are saved as resources with `slot` set to the
// topic's key, so renaming a topic here keeps its video as long as the key stays the same.

export interface OutlineTopic { key: string; name: string }
export interface OutlineSection { key: string; name: string; topics: OutlineTopic[] }
export interface Outline { rating: string; sections: OutlineSection[] }

const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const build = (prefix: string, rating: string, secs: [string, string[]][]): Outline => ({
  rating,
  sections: secs.map(([name, topics]) => {
    const key = `${prefix}.${slug(name)}`;
    // "Name|old-slug" keeps a renamed topic's key, so videos already added to it stay attached.
    return { key, name, topics: topics.map((t) => { const [n, k] = t.split("|"); return { key: `${key}.${k ?? slug(n)}`, name: n }; }) };
  }),
});

export const OUTLINES: Outline[] = [
  build("ppl", "Private", [
    ["Aerodynamics", [
      "The four forces", "Lift: Bernoulli and Newton", "Airfoils and relative wind", "Angle of attack", "Induced drag", "Parasite drag",
      "Total drag and L/D max", "Ground effect", "Stability: longitudinal, lateral, directional", "Left-turning tendencies",
      "Load factor in turns", "Stalls", "Spins", "Maneuvering speed (Va)",
    ]],
    ["Aircraft systems", [
      "The piston engine (four-stroke cycle)", "Ignition and magnetos", "Fuel system", "Carburetor and carburetor ice", "Fuel injection", "Mixture and leaning",
      "Oil system", "Electrical system", "Propellers", "Landing gear and brakes", "Flight controls and trim", "Flaps",
      "Pitot-static instruments", "Gyroscopic instruments", "Magnetic compass and its errors", "Glass cockpit and ADAHRS|glass-cockpit-g1000",
    ]],
    ["Performance & limitations", [
      "Density altitude", "Weight and balance", "Center of gravity", "Takeoff and landing performance charts", "Climb and cruise performance",
      "Airspeeds", "V-speeds", "Crosswind component",
    ]],
    ["Weather theory", [
      "The atmosphere and pressure", "Temperature and lapse rates", "Moisture, dew point and fog", "Clouds", "Atmospheric stability",
      "Air masses and fronts", "Wind, mountain waves and turbulence", "Thunderstorms", "Icing", "Wind shear",
    ]],
    ["Weather services", [
      "METARs", "TAFs", "Graphical forecasts (GFA)", "Winds and temperatures aloft", "PIREPs", "AIRMETs, SIGMETs and convective SIGMETs",
      "Surface analysis and prog charts", "Radar and satellite", "Getting a weather briefing",
    ]],
    ["Airspace", [
      "Airspace overview", "Class A", "Class B", "Class C", "Class D", "Class E", "Class G", "Special use airspace", "TFRs",
      "VFR weather minimums", "Speed limits", "Transponder and ADS-B requirements",
    ]],
    ["Airport operations", [
      "Runway markings and signs", "Airport lighting", "Traffic patterns", "Wake turbulence", "Towered airport operations",
      "Non-towered airport operations", "Light gun signals", "Runway incursion avoidance", "LAHSO",
    ]],
    ["Radio communications", [
      "Phraseology and the phonetic alphabet", "ATIS", "Clearance, ground and tower calls", "CTAF calls", "Flight following",
      "Emergency communications",
    ]],
    ["Navigation", [
      "Reading a sectional chart", "Pilotage and dead reckoning", "The E6B and wind triangle", "VOR navigation", "GPS navigation",
      "Cross-country planning and the nav log", "Diversions", "Lost procedures", "Chart Supplement",
    ]],
    ["Regulations", [
      "Student pilot privileges and limitations", "Private pilot privileges and limitations", "Currency and the flight review",
      "Medical certificates and BasicMed", "Required documents and inspections", "Required equipment (91.205)",
      "Inoperative equipment (91.213)", "Right-of-way rules", "VFR fuel requirements", "Alcohol and drugs", "NTSB 830 accident reporting",
    ]],
    ["Aeromedical & decision making", [
      "Hypoxia", "Hyperventilation", "Spatial disorientation and illusions", "Carbon monoxide", "Fitness to fly (IMSAFE)",
      "Aeronautical decision making", "Hazardous attitudes", "Risk management (PAVE)", "Night vision",
    ]],
    ["Flight maneuvers", [
      "Preflight inspection", "Normal takeoff and landing", "Crosswind takeoff and landing", "Short-field takeoff and landing",
      "Soft-field takeoff and landing", "Forward slip", "Go-around", "Slow flight", "Power-off stalls", "Power-on stalls", "Steep turns",
      "Ground reference maneuvers", "Emergency approach and landing", "Basic attitude instrument flying", "Night flying",
    ]],
    ["Checkride prep", ["How the ACS works", "The oral exam", "The flight portion", "What to bring"]],
  ]),
  build("ifr", "Instrument", [
    ["Instruments & attitude flying", [
      "Flight instruments and their errors", "Attitude instrument flying and the scan", "Partial panel", "Unusual attitude recovery",
      "Spatial disorientation in IMC", "Autopilot and automation",
    ]],
    ["IFR regulations", [
      "Instrument currency and the IPC", "When IFR is required", "IFR fuel requirements", "Alternate requirements and minimums",
      "IFR equipment and inspections", "VOR checks", "Minimum altitudes", "Required reports to ATC",
    ]],
    ["The IFR system & charts", [
      "IFR en route charts", "Victor airways and T-routes", "MEA, MOCA, MRA, MCA and MAA", "Filing an IFR flight plan",
      "Copying clearances (CRAFT)", "Working with ATC",
    ]],
    ["Departures & arrivals", ["Takeoff minimums and climb gradients", "Obstacle departure procedures", "SIDs", "STARs", "Void times and release times"]],
    ["Holding", ["Holding pattern basics", "Holding entries", "Wind correction and timing", "The 5 T's"]],
    ["Approaches", [
      "Reading an approach chart", "Approach briefing", "ILS approaches", "Localizer approaches", "RNAV (GPS) approaches: LPV, LNAV/VNAV, LNAV",
      "VOR approaches", "Procedure turns and hold-in-lieu", "Circling approaches", "Missed approaches", "Descending below minimums (91.175)",
    ]],
    ["GPS & navigation", ["How GPS and WAAS work", "RAIM", "Database currency", "GPS on conventional approaches", "The VOR MON"]],
    ["Emergencies", ["Lost communications", "Instrument and system failures in IMC", "Declaring an emergency"]],
    ["Weather for IFR", ["IFR weather planning", "Icing and the freezing level", "Thunderstorms and convective weather", "Go/no-go decisions"]],
    ["Checkride prep", ["The instrument oral", "The instrument flight profile"]],
  ]),
  build("cpl", "Commercial", [
    ["Commercial privileges & regs", ["Commercial privileges and limitations", "Holding out and common carriage", "Second-class medical", "Aeronautical experience requirements"]],
    ["Complex & TAA airplanes", ["Constant-speed propellers", "Retractable landing gear", "Technically advanced airplanes", "Complex endorsement"]],
    ["Advanced aerodynamics", ["Load factor and accelerated stalls", "Energy management", "Turning performance"]],
    ["Commercial maneuvers", ["Steep turns (commercial)", "Steep spirals", "Chandelles", "Lazy eights", "Eights on pylons", "Power-off 180 accuracy landing", "Emergency descent"]],
    ["High-altitude operations", ["Supplemental oxygen (91.211)", "Pressurization", "High-altitude physiology"]],
    ["Checkride prep", ["The commercial oral", "The commercial flight profile"]],
  ]),
  build("me", "Multi-Engine", [
    ["Multi-engine aerodynamics", ["The critical engine", "Vmc and what affects it", "Vyse and Vxse", "Zero sideslip", "Single-engine performance"]],
    ["Systems", ["Multi-engine systems overview", "Feathering propellers", "Fuel crossfeed"]],
    ["Procedures", ["Engine failure on takeoff", "Engine failure in flight (identify, verify, feather)", "Vmc demonstration", "Single-engine approach and landing"]],
  ]),
  build("cfi", "CFI", [
    ["Fundamentals of instructing", [
      "Human behavior", "Effective communication", "The learning process", "Levels of learning", "Laws of learning",
      "The teaching process", "Teaching methods", "Assessment and critique", "Planning instruction and lesson plans",
      "Instructor responsibilities and professionalism", "Techniques of flight instruction", "Risk management and SRM",
    ]],
    ["Endorsements & regulations", ["CFI privileges and limitations", "Writing endorsements (AC 61-65)", "Student solo endorsements", "Recommending for a checkride"]],
    ["Teaching from the right seat", ["Flying from the right seat", "Teaching takeoffs and landings", "Teaching stalls and slow flight", "Teaching performance maneuvers", "Spin training"]],
    ["Checkride prep", ["The CFI oral and lesson plans", "The CFI flight"]],
  ]),
  build("cfii", "CFII", [
    ["Teaching instrument flying", ["Teaching the scan", "Teaching partial panel and unusual attitudes", "Teaching holds", "Teaching approaches"]],
    ["Instrument instructor duties", ["The instrument proficiency check", "Instrument endorsements", "Logging instrument time and approaches"]],
    ["Checkride prep", ["The CFII oral", "The CFII flight"]],
  ]),
];

export const outlineFor = (rating: string) => OUTLINES.find((o) => o.rating === rating);
export const OUTLINE_RATINGS = OUTLINES.map((o) => o.rating);

/**
 * Flashcards to practice after each course section: syllabus ground-module decks ("syl-G8") and
 * checkride oral-bank decks ("bank-ppl-bd"). Decks a student doesn't have are simply skipped.
 */
export const PRACTICE: Record<string, string[]> = {
  "ppl.aerodynamics": ["syl-G8", "bank-ppl-bd"],
  "ppl.aircraft-systems": ["syl-G7", "bank-ppl-bs"],
  "ppl.performance-and-limitations": ["syl-G12"],
  "ppl.weather-theory": ["syl-G11"],
  "ppl.weather-services": ["syl-G4", "bank-ppl-bw"],
  "ppl.airspace": ["syl-G3", "syl-G10", "bank-ppl-bn", "bank-ppl-chart"],
  "ppl.airport-operations": ["syl-G5", "bank-ppl-bo"],
  "ppl.radio-communications": ["syl-G1"],
  "ppl.navigation": ["syl-G2", "syl-G13", "syl-G14"],
  "ppl.regulations": ["syl-SOLO-REGS", "syl-G9", "syl-G16", "bank-ppl-bq"],
  "ppl.aeromedical-and-decision-making": ["syl-G6", "syl-G15", "bank-ppl-bx"],
  "ppl.flight-maneuvers": ["bank-ppl-flt"],
  "ppl.checkride-prep": ["syl-G17"],
  "ifr.instruments-and-attitude-flying": ["syl-IG1", "syl-IG2", "syl-IG3", "bank-ifr-eq"],
  "ifr.ifr-regulations": ["syl-IG4", "bank-ifr-pap"],
  "ifr.the-ifr-system-and-charts": ["syl-IG5", "bank-ifr-enr"],
  "ifr.departures-and-arrivals": ["bank-ifr-dep"],
  "ifr.holding": ["syl-IG6", "bank-ifr-hold"],
  "ifr.approaches": ["syl-IG7", "bank-ifr-app"],
  "ifr.gps-and-navigation": ["syl-IG8"],
  "ifr.emergencies": ["syl-IG9", "bank-ifr-lc"],
  "ifr.weather-for-ifr": ["syl-IG10", "bank-ifr-wx"],
  "ifr.checkride-prep": ["syl-IG11", "bank-ifr-plan", "bank-ifr-acs", "bank-ifr-flt"],
  "cpl.commercial-privileges-and-regs": ["syl-CG1", "bank-comm-pap", "bank-comm-leg"],
  "cpl.complex-and-taa-airplanes": ["syl-CG3", "bank-comm-sys"],
  "cpl.advanced-aerodynamics": ["syl-CG2", "bank-comm-perf"],
  "cpl.commercial-maneuvers": ["bank-comm-flt"],
  "cpl.high-altitude-operations": ["bank-comm-aero"],
  "cpl.checkride-prep": ["syl-CG4", "syl-CG5", "bank-comm-air", "bank-comm-plan"],
  "me.multi-engine-aerodynamics": ["bank-me-aero", "bank-me-lim"],
  "me.systems": ["bank-me-sys", "bank-me-elec", "bank-me-ice"],
  "me.procedures": ["bank-me-emer", "bank-me-norm", "bank-me-reg", "bank-me-flt"],
  "cfi.fundamentals-of-instructing": ["syl-FG1", "syl-FG2", "syl-FG3", "syl-FG4", "syl-FG5", "bank-cfi-foi"],
  "cfi.endorsements-and-regulations": ["syl-FG6", "bank-cfi-end", "bank-cfi-rec"],
  "cfi.teaching-from-the-right-seat": ["syl-FG7", "syl-FG8"],
  "cfi.checkride-prep": ["bank-cfi-risk", "bank-cfi-rwy", "bank-cfi-clg", "bank-cfi-eop"],
  "cfii.teaching-instrument-flying": ["syl-IIG1", "syl-IIG3", "bank-cfii-aif", "bank-cfii-proc", "bank-cfii-foi"],
  "cfii.instrument-instructor-duties": ["syl-IIG2", "bank-cfii-elig"],
  "cfii.checkride-prep": ["bank-cfii-emer", "bank-cfii-flt"],
};

/** Your own additions to a rating's course: new sections, and new topics in any section. */
export interface CourseEdits {
  sections?: { key: string; name: string }[];
  topics?: Record<string, { key: string; name: string }[]>; // section key → added topics
  hidden?: string[]; // built-in topics (or sections) removed from this course
}
/** The built-in outline with additions merged in: added topics go at the end of their section, added sections at the end. */
export function outlineWith(rating: string, ...edits: (CourseEdits | undefined)[]): Outline | undefined {
  const base = outlineFor(rating);
  if (!base) return undefined;
  const secs: OutlineSection[] = base.sections.map((s) => ({ ...s, topics: [...s.topics] }));
  const prefix = base.sections[0]?.key.split(".")[0] + ".";
  for (const e of edits) for (const s of e?.sections ?? []) if (s.key.startsWith(prefix) && !secs.some((x) => x.key === s.key)) secs.push({ key: s.key, name: s.name, topics: [] });
  for (const e of edits)
    for (const [sk, ts] of Object.entries(e?.topics ?? {})) {
      const sec = secs.find((x) => x.key === sk);
      if (sec) for (const t of ts) if (!sec.topics.some((x) => x.key === t.key)) sec.topics.push(t);
    }
  const hidden = new Set(edits.flatMap((e) => e?.hidden ?? []));
  if (!hidden.size) return { rating, sections: secs };
  return { rating, sections: secs.filter((s) => !hidden.has(s.key)).map((s) => ({ ...s, topics: s.topics.filter((t) => !hidden.has(t.key)) })) };
}
