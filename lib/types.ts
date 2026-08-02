export type Role = "pending" | "staff" | "tss" | "rrt" | "admin";
export type DutyStatus = "off_duty" | "available" | "dispatched";
export type CallStatus = "open" | "en_route" | "on_scene" | "closed";

export type IncidentType =
  | "sc_deploy"
  | "medical"
  | "tow"
  | "marshal"
  | "all_clear"
  | "crash"
  | "off_track"
  | "other";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  callsign: string | null;
  role: Role;
  duty_status: DutyStatus;
  current_call_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Call {
  id: number;
  incident_type: IncidentType;
  location: string;
  /** Where on the map, when the location was picked there. Null for free text. */
  location_x: number | null;
  location_y: number | null;
  /** Which track those coordinates belong to. */
  track_id: number | null;
  status: CallStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface CallUnit {
  call_id: number;
  profile_id: string;
  assigned_at: string;
}

export type RaceState =
  | "none"
  | "starting_soon"
  | "in_progress"
  | "paused"
  | "finished";

export interface RaceStatus {
  id: number;
  state: RaceState;
  label: string | null;
  updated_by: string | null;
  updated_at: string;
}

/** A point on the track map, in fractions (0–1) of the background image. */
export interface MapPoint {
  x: number;
  y: number;
}

export interface Track {
  id: number;
  name: string;
  image_url: string | null;
  /** Background image width / height. Drives the map's aspect ratio. */
  aspect: number;
  path: MapPoint[];
  closed: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Single row: which track the server is racing on right now. */
export interface MapConfig {
  id: number;
  active_track_id: number | null;
  updated_by: string | null;
  updated_at: string;
}

export interface MapMarker {
  id: number;
  track_id: number;
  name: string;
  x: number;
  y: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
