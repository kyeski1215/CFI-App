// Flight mock checkride: the ACS flight tasks for each rating and the tolerances the examiner holds you to.
// Summarized from the FAA Airman Certification Standards; always check the current ACS edition, which wins
// if anything here differs.

export interface FlightTask { id: string; area: string; name: string; tol: string[] }

const T = (area: string, list: [string, string, string[]][]): FlightTask[] => list.map(([id, name, tol]) => ({ id, area, name, tol }));

const PPL: FlightTask[] = [
  ...T("Preflight & ground ops", [
    ["preflight", "Preflight inspection", ["Uses the checklist", "Identifies airworthiness items and discrepancies"]],
    ["taxi", "Taxiing", ["Proper control positions for the wind", "Stays on the taxiway centerline, correct speed", "Complies with markings, signs and ATC"]],
    ["runup", "Before-takeoff check", ["Uses the checklist", "Positions the airplane properly", "Can explain each check and its limits"]],
  ]),
  ...T("Takeoffs, landings & go-arounds", [
    ["nto", "Normal takeoff and climb", ["Vy +10/−5 kt", "Directional control on the centerline", "Correct climb attitude and trim"]],
    ["nld", "Normal approach and landing", ["Approach speed +10/−5 kt", "Stabilized approach", "Touchdown within 400 ft beyond or on the point", "On the centerline, no side drift"]],
    ["xto", "Crosswind takeoff and landing", ["Proper wind correction through takeoff and landing", "Speeds +10/−5 kt", "On the centerline, no side drift"]],
    ["sfto", "Soft-field takeoff and climb", ["Lifts off at the lowest practical speed", "Stays in ground effect to accelerate", "Vx or Vy +10/−5 kt"]],
    ["sfld", "Soft-field approach and landing", ["Approach speed +10/−5 kt", "Touches down softly, minimum descent rate", "Holds the nosewheel off"]],
    ["stto", "Short-field takeoff and maximum-performance climb", ["Uses all available runway", "Vx +10/−5 kt until the obstacle is cleared", "Then Vy +10/−5 kt"]],
    ["stld", "Short-field approach and landing", ["Approach speed +10/−5 kt", "Touchdown within 200 ft beyond or on the point", "No float, proper braking"]],
    ["slip", "Forward slip to a landing", ["Proper slip control and alignment", "Touchdown within 400 ft beyond or on the point"]],
    ["ga", "Go-around / rejected landing", ["Timely decision", "Full power, positive climb", "Vx or Vy +10/−5 kt", "Flaps and trim cleaned up properly"]],
  ]),
  ...T("Performance & ground reference", [
    ["steep", "Steep turns", ["Bank 45° ±5°", "Altitude ±100 ft", "Airspeed ±10 kt", "Rollout heading ±10°"]],
    ["gref", "Ground reference maneuver", ["Altitude ±100 ft", "Airspeed ±10 kt", "Correct wind correction around the reference"]],
  ]),
  ...T("Navigation", [
    ["pilotage", "Pilotage and dead reckoning", ["Altitude ±200 ft", "Heading ±15°", "Identifies checkpoints and arrives on time"]],
    ["divert", "Diversion", ["Prompt decision and heading to the alternate", "Altitude ±200 ft", "Heading ±15°"]],
    ["lost", "Lost procedures", ["Climbs, communicates, confesses, complies, conserves", "Uses all available aids"]],
  ]),
  ...T("Slow flight & stalls", [
    ["slow", "Maneuvering during slow flight", ["Altitude ±100 ft", "Heading ±10°", "Airspeed +10/−0 kt", "Bank in turns ±10°", "No stall warning"]],
    ["posall", "Power-off stall", ["Heading ±10° (straight) or bank ±10° (turning, up to 20°)", "Recovers promptly at the stall", "No secondary stall"]],
    ["ponstall", "Power-on stall", ["Heading ±10° (straight) or bank ±10° (turning, up to 20°)", "Recovers promptly at the stall", "No secondary stall"]],
  ]),
  ...T("Basic instrument maneuvers", [
    ["bai-sl", "Straight and level (hood)", ["Altitude ±200 ft", "Heading ±20°", "Airspeed ±10 kt"]],
    ["bai-cd", "Constant airspeed climbs and descents (hood)", ["Airspeed ±10 kt", "Heading ±20°", "Levels off at altitude ±200 ft"]],
    ["bai-turn", "Turns to headings (hood)", ["Standard rate", "Altitude ±200 ft", "Rolls out on heading ±20°"]],
    ["ua", "Unusual attitude recovery (hood)", ["Correct recovery order", "No excessive load or airspeed"]],
  ]),
  ...T("Emergency operations", [
    ["edesc", "Emergency descent", ["Correct configuration", "Airspeed ±10 kt of the target"]],
    ["eland", "Emergency approach and landing (simulated)", ["Best glide +10/−5 kt", "Picks a suitable field promptly", "Runs the checklist", "Plans and flies the approach to the field"]],
    ["sysmal", "Systems and equipment malfunctions", ["Recognizes the malfunction", "Runs the checklist", "Decides on the right course of action"]],
  ]),
  ...T("Night & postflight", [
    ["night", "Night preparation (oral)", ["Lighting, illusions, equipment and personal minimums"]],
    ["after", "After landing, parking and securing", ["Clears the runway properly", "Uses the checklist to secure the airplane"]],
  ]),
];

const COMM: FlightTask[] = [
  ...T("Takeoffs, landings & go-arounds", [
    ["nto", "Normal takeoff and climb", ["Vy ±5 kt", "Directional control on the centerline"]],
    ["nld", "Normal approach and landing", ["Approach speed ±5 kt", "Touchdown within 200 ft beyond or on the point", "On the centerline"]],
    ["sfto", "Soft-field takeoff and climb", ["Lifts off at the lowest practical speed", "Vx or Vy ±5 kt"]],
    ["sfld", "Soft-field approach and landing", ["Approach speed ±5 kt", "Touches down softly, nosewheel off"]],
    ["stto", "Short-field takeoff and maximum-performance climb", ["Vx ±5 kt until the obstacle is cleared", "Then Vy ±5 kt"]],
    ["stld", "Short-field approach and landing", ["Approach speed ±5 kt", "Touchdown within 100 ft beyond or on the point"]],
    ["p180", "Power-off 180° accuracy approach and landing", ["Power to idle abeam the point", "No slipping in the flare", "Touchdown within 200 ft beyond or on the point"]],
    ["ga", "Go-around / rejected landing", ["Timely decision", "Vx or Vy ±5 kt"]],
  ]),
  ...T("Performance maneuvers", [
    ["steep", "Steep turns", ["Bank 50° ±5°", "Altitude ±100 ft", "Airspeed ±10 kt", "Rollout heading ±10°"]],
    ["spiral", "Steep spiral", ["At least 3 turns, constant radius", "Airspeed ±10 kt", "Rollout heading ±10°"]],
    ["chandelle", "Chandelles", ["Bank about 30°", "Rolls out at 180° ±10°", "Just above stall speed, no stall"]],
    ["lazy8", "Lazy eights", ["Altitude ±100 ft at the 180° points", "Airspeed ±10 kt at the 180° points", "Heading ±10° at the 180° points", "Symmetrical loops"]],
    ["eop", "Eights on pylons", ["Correct pivotal altitude", "Line of sight stays on the pylon (minor drift only)"]],
  ]),
  ...T("Slow flight & stalls", [
    ["slow", "Maneuvering during slow flight", ["Altitude ±50 ft", "Heading ±5°", "Airspeed +5/−0 kt", "Bank in turns ±5°", "No stall warning"]],
    ["posall", "Power-off stall", ["Heading ±5° (straight) or bank ±5° (turning)", "Recovers promptly, no secondary stall"]],
    ["ponstall", "Power-on stall", ["Heading ±5° (straight) or bank ±5° (turning)", "Recovers promptly, no secondary stall"]],
    ["accel", "Accelerated stall", ["Bank 45° ±5°", "Recovers promptly at the first indication"]],
  ]),
  ...T("Navigation & emergencies", [
    ["pilotage", "Pilotage and dead reckoning", ["Altitude ±100 ft", "Heading ±10°"]],
    ["divert", "Diversion", ["Prompt decision", "Altitude ±100 ft", "Heading ±10°"]],
    ["edesc", "Emergency descent", ["Correct configuration", "Airspeed ±5 kt of the target"]],
    ["eland", "Emergency approach and landing (simulated)", ["Best glide ±5 kt", "Suitable field and checklist", "Flies the approach to the field"]],
  ]),
];

const IFR: FlightTask[] = [
  ...T("Departure & en route", [
    ["clr", "Compliance with ATC clearances", ["Copies and reads back correctly", "Complies promptly"]],
    ["dep", "Departure procedure", ["Altitude ±100 ft", "Heading ±10°", "Airspeed ±10 kt", "Course within ¾-scale deflection"]],
    ["track", "Intercepting and tracking courses", ["Course within ¾-scale deflection", "Altitude ±100 ft", "Airspeed ±10 kt"]],
  ]),
  ...T("Holding", [
    ["hold", "Holding procedure", ["Correct entry", "Altitude ±100 ft", "Airspeed ±10 kt", "Heading ±10°", "Course within ¾-scale deflection", "Correct timing and wind correction"]],
  ]),
  ...T("Attitude instrument flying", [
    ["ua", "Recovery from unusual attitudes", ["Prompt, correct recovery order", "Stays within the airplane's limits"]],
    ["pp", "Partial panel (loss of primary instruments)", ["Recognizes the failure", "Altitude ±100 ft", "Heading ±10°", "Airspeed ±10 kt"]],
  ]),
  ...T("Approaches", [
    ["npa", "Nonprecision approach", ["Altitude ±100 ft before the final fix", "MDA +100/−0 ft", "Airspeed ±10 kt", "Course within ¾-scale deflection", "Correct missed approach point"]],
    ["pa", "Precision approach (ILS or LPV)", ["Localizer and glideslope within ¾-scale deflection", "Airspeed ±10 kt", "Decision made at DA", "Stabilized approach"]],
    ["pp-app", "Partial panel approach", ["Altitude ±100 ft before the final fix", "MDA +100/−0 ft", "Airspeed ±10 kt", "Course within ¾-scale deflection"]],
    ["ma", "Missed approach", ["Starts the missed promptly", "Airspeed ±10 kt", "Heading ±10°", "Altitude ±100 ft", "Follows the published missed"]],
    ["circle", "Circling approach", ["MDA +100/−0 ft", "Bank 30° or less", "Stays within the circling area", "Descends only when in position to land"]],
    ["land", "Landing from an instrument approach", ["Transitions to visual at the right point", "Lands within the touchdown zone"]],
  ]),
  ...T("Emergencies", [
    ["lc", "Loss of communications", ["Correct route and altitude (91.185)", "Squawks 7600"]],
    ["eng", "Engine or system failure in IMC", ["Recognizes it promptly", "Runs the checklist", "Plans a safe outcome"]],
  ]),
];

const ME: FlightTask[] = [
  ...T("Multiengine operations", [
    ["vmc", "Vmc demonstration", ["Recognizes loss of directional control", "Heading ±10° until recovery", "Recovers promptly"]],
    ["efto", "Engine failure during takeoff (before Vmc)", ["Closes both throttles promptly", "Stops on the runway, on the centerline"]],
    ["efa", "Engine failure after liftoff", ["Identifies, verifies, feathers", "Vyse ±5 kt", "Heading ±10°", "Bank toward the good engine as needed"]],
    ["oei", "Maneuvering with one engine inoperative", ["Altitude ±100 ft", "Heading ±10°", "Airspeed ±10 kt", "Bank ±5°"]],
    ["oeiapp", "Approach and landing with one engine inoperative", ["Airspeed ±5 kt", "Stabilized approach", "Touches down on the point"]],
  ]),
  ...T("Performance & slow flight", [
    ["steep", "Steep turns", ["Bank 45° ±5° (private) or 50° (commercial)", "Altitude ±100 ft", "Airspeed ±10 kt", "Rollout heading ±10°"]],
    ["slow", "Maneuvering during slow flight", ["Altitude ±100 ft", "Heading ±10°", "Airspeed +10/−0 kt"]],
    ["stalls", "Power-off and power-on stalls", ["Heading or bank ±10°", "Recovers promptly, no secondary stall"]],
  ]),
  ...T("Takeoffs & landings", [
    ["nto", "Normal takeoff and climb", ["Vy +10/−5 kt", "Directional control"]],
    ["nld", "Normal approach and landing", ["Approach speed +10/−5 kt", "On the point and centerline"]],
    ["stld", "Short-field approach and landing", ["Approach speed +10/−5 kt", "Touchdown on the point"]],
    ["ga", "Go-around", ["Timely decision", "Correct cleanup", "Vy +10/−5 kt"]],
  ]),
];

/** Flight tasks for a mock checkride bank (CFI and CFII fly the commercial and instrument tasks while teaching). */
export const FLIGHT_TASKS: Record<string, FlightTask[]> = { ppl: PPL, comm: COMM, cfi: COMM, ifr: IFR, cfii: IFR, me: ME };
export const flightTasksFor = (bank: string) => FLIGHT_TASKS[bank] ?? [];

export type TolMark = "in" | "out";
export interface FlightResult { marks?: Record<number, TolMark>; note?: string }
/** A task is in tolerance when every tolerance is marked in, out if any is out, open otherwise. */
export function taskStatus(t: FlightTask, r?: FlightResult): "in" | "out" | "partial" | "open" {
  const m = r?.marks ?? {};
  const vals = t.tol.map((_, i) => m[i]);
  if (vals.some((v) => v === "out")) return "out";
  if (vals.length && vals.every((v) => v === "in")) return "in";
  return vals.some(Boolean) ? "partial" : "open";
}
