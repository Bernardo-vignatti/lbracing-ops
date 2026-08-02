import type {
  CallStatus,
  DutyStatus,
  IncidentType,
  RaceState,
  Role,
} from "./types";

/**
 * Quick Deploy buttons, in the order they appear on the board.
 * `quick: false` types exist on calls but aren't given a one-tap button.
 */
export const INCIDENT_TYPES: Record<
  IncidentType,
  { label: string; short: string; color: string; quick: boolean }
> = {
  sc_deploy: {
    label: "Safety Car Deploy",
    short: "SC DEPLOY",
    color: "#f5c518",
    quick: true,
  },
  medical: {
    label: "Medical Car Deploy",
    short: "MEDICAL",
    color: "#ef3b3b",
    quick: true,
  },
  tow: {
    label: "Tow Truck Deploy",
    short: "TOW",
    color: "#f5811f",
    quick: true,
  },
  marshal: {
    label: "Track Marshal Deploy",
    short: "MARSHAL",
    color: "#3b82f6",
    quick: true,
  },
  all_clear: {
    label: "All Clear / Race Resume",
    short: "ALL CLEAR",
    color: "#22c55e",
    quick: true,
  },
  crash: { label: "Crash", short: "CRASH", color: "#e11d48", quick: false },
  off_track: {
    label: "Off-track Incident",
    short: "OFF-TRACK",
    color: "#a855f7",
    quick: false,
  },
  other: { label: "Other", short: "OTHER", color: "#8b93a3", quick: false },
};

export const QUICK_DEPLOY_TYPES = (
  Object.keys(INCIDENT_TYPES) as IncidentType[]
).filter((t) => INCIDENT_TYPES[t].quick);

export const CALL_STATUSES: Record<
  CallStatus,
  { label: string; color: string }
> = {
  open: { label: "Open", color: "#f5c518" },
  en_route: { label: "Units En Route", color: "#f5811f" },
  on_scene: { label: "On Scene", color: "#3b82f6" },
  closed: { label: "Closed", color: "#8b93a3" },
};

/** Status advance order used by the "Advance" button on a call card. */
export const STATUS_FLOW: CallStatus[] = [
  "open",
  "en_route",
  "on_scene",
  "closed",
];

export const DUTY_STATUSES: Record<
  DutyStatus,
  { label: string; color: string }
> = {
  available: { label: "Available", color: "#22c55e" },
  dispatched: { label: "Dispatched", color: "#f5811f" },
  off_duty: { label: "Off Duty", color: "#8b93a3" },
};

/**
 * The race-status banner. `live` states get the pulsing dot, so everyone can
 * tell at a glance whether cars are actually on track.
 */
export const RACE_STATES: Record<
  RaceState,
  { label: string; short: string; color: string; live: boolean }
> = {
  none: {
    label: "No Active Race",
    short: "NO RACE",
    color: "#8b93a3",
    live: false,
  },
  starting_soon: {
    label: "Race Starting Soon",
    short: "STARTING SOON",
    color: "#f5c518",
    live: false,
  },
  in_progress: {
    label: "Race in Progress",
    short: "RACE LIVE",
    color: "#22c55e",
    live: true,
  },
  paused: {
    label: "Race Paused — Yellow / Red Flag",
    short: "RACE PAUSED",
    color: "#ef3b3b",
    live: true,
  },
  finished: {
    label: "Race Finished",
    short: "FINISHED",
    color: "#3b82f6",
    live: false,
  },
};

export const RACE_STATE_FLOW: RaceState[] = [
  "none",
  "starting_soon",
  "in_progress",
  "paused",
  "finished",
];

/** Teams shown as groups in the units panel and roster. `pending` is not a team. */
export const TEAMS: { role: Role; label: string }[] = [
  { role: "admin", label: "Command" },
  { role: "staff", label: "Staff" },
  { role: "tss", label: "TSS" },
  { role: "rrt", label: "RRT" },
];

export const ROLE_LABELS: Record<Role, string> = {
  pending: "Pending",
  admin: "Admin",
  staff: "Staff",
  tss: "TSS",
  rrt: "RRT",
};

/**
 * Fallback list for the location autocomplete, used until the track map has
 * markers on it — once it does, the picker offers those instead, since they are
 * the names the map itself shows. The picker always accepts free text too.
 */
export const COMMON_LOCATIONS: string[] = [
  "Main Straight",
  "Start / Finish Line",
  "Pit Lane",
  "Pit Entry",
  "Pit Exit",
  "Turn 1",
  "Turn 2",
  "Turn 3",
  "Turn 4",
  "Turn 5",
  "Hairpin",
  "Chicane",
  "Back Straight",
  "Postal Road",
  "Route 68",
  "Highway North",
  "Highway South",
  "Bridge",
  "Tunnel",
  "Roundabout",
  "Airport",
  "Industrial Park",
  "Quarry",
  "Bank",
  "Hospital",
  "Fire Department",
  "Sheriff's Office",
  "Gas Station",
  "Parking Garage",
  "Paddock",
  "Grid",
  "Spectator Area",
];
