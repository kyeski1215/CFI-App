// Your name and school (shown to students instead of your email), kept as a synced record.
import { get, put, useRecord, type BaseRec } from "./store";
import type { CourseEdits } from "../data/videoOutline";

export interface Profile extends BaseRec {
  displayName?: string;
  schoolName?: string;
  logo?: string; // small image as a data URL
  /** Sections a new flight's notes start with (Settings → New flight notes). Unset = follow your last flight. */
  segDefaults?: { vfr?: string[]; ifr?: string[] };
  /** Your private key for the mock banks' examiner codes, e.g. { A: "Steve" }. Never shared with students. */
  examinerNames?: Record<string, string>;
  /** Your quick-pick airports for instrument approaches (overrides your school pack's list). */
  airports?: string[];
  /** Pack owner: include your examiner names in the pack for its member CFIs. */
  packShareNames?: boolean;
  /** Your sections and topics added to the video course, by rating. */
  courseEdits?: Record<string, CourseEdits>;
  /** Your "getting started" list for new students (Settings). Empty = the app's default. */
  starterText?: string;
  /** Chair fly: your edits to the built-in flows, your own flows, and your home airport details. */
  flowEdits?: Record<string, import("./chairfly").FlowEdit>;
  customFlows?: import("../data/flows").Flow[];
  flowPlace?: import("./chairfly").FlowPlace;
}
const ID = "me";
export const useProfile = () => useRecord<Profile>("profile", ID);
export const getProfile = () => get<Profile>("profile", ID);
export function saveProfile(p: Partial<Profile>) {
  const cur = getProfile();
  const now = Date.now();
  put<Profile>("profile", { id: ID, createdAt: cur?.createdAt ?? now, updatedAt: now, ...cur, ...p });
}

/** Shrink a picked image to a small square-ish logo (max 160 px) so it syncs and shares quickly. */
export function logoFromFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 160;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't an image the browser can read.")); };
    img.src = url;
  });
}
