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
      "V-speeds", "Crosswind component",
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
