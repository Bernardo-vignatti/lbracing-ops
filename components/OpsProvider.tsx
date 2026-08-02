"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { canDispatch, canSetRaceStatus } from "@/lib/permissions";
import { MAP_BUCKET } from "@/lib/map";
import type {
  Call,
  CallStatus,
  CallUnit,
  DutyStatus,
  IncidentType,
  MapConfig,
  MapMarker,
  MapPoint,
  Profile,
  RaceState,
  RaceStatus,
  Track,
} from "@/lib/types";

type Connection = "connecting" | "live" | "down";

/**
 * How the "went away without saying so" detection is tuned.
 *
 * Presence is the trigger: the WebSocket dropping is what tells us somebody
 * closed the tab, lost signal or had their phone lock. The heartbeat is the
 * confirmation, so a client that merely *thinks* someone left can never take a
 * working unit off the board — see `mark_unit_off_duty` in supabase/schema.sql,
 * which refuses while the target is still beating (12s window).
 */
const HEARTBEAT_MS = 10_000;
/** Long enough to ride out a refresh or a tunnel, short enough to be useful. */
const PRESENCE_GRACE_MS = 15_000;
/** Backstop sweep, for when the *last* person online is the one who left. */
const SWEEP_MS = 60_000;

/** Set when *this* user is put on a call, so the app can make a noise about it. */
interface DispatchAlert {
  callId: number;
  at: number;
}

interface OpsState {
  ready: boolean;
  connection: Connection;
  me: Profile | null;
  calls: Call[];
  profiles: Profile[];
  callUnits: CallUnit[];
  race: RaceStatus | null;
  tracks: Track[];
  mapMarkers: MapMarker[];
  activeTrackId: number | null;
  alert: DispatchAlert | null;
  toast: string | null;
}

interface OpsApi extends OpsState {
  /** Whether the signed-in user may open and manage calls (staff/admin). */
  canDispatch: boolean;
  /** Whether the signed-in user may declare a race live (admin only). */
  canSetRaceStatus: boolean;
  /** Non-closed calls, most recent first. */
  activeCalls: Call[];
  closedCalls: Call[];
  profileById: (id: string) => Profile | undefined;
  unitsOnCall: (callId: number) => Profile[];
  dismissToast: () => void;

  /** The circuit the server is racing on — what dispatch picks locations from. */
  activeTrack: Track | null;
  trackById: (id: number | null) => Track | undefined;
  markersForTrack: (trackId: number | null) => MapMarker[];

  createCall: (input: {
    incident_type: IncidentType;
    location: string;
    point?: MapPoint | null;
    notes?: string;
    unitIds?: string[];
  }) => Promise<number | null>;
  setCallStatus: (callId: number, status: CallStatus) => Promise<void>;
  updateCall: (
    callId: number,
    patch: Partial<
      Pick<
        Call,
        "location" | "location_x" | "location_y" | "track_id" | "notes" | "incident_type"
      >
    >
  ) => Promise<void>;
  assignUnit: (callId: number, profileId: string) => Promise<void>;
  unassignUnit: (callId: number, profileId: string) => Promise<void>;
  setMyDuty: (status: DutyStatus) => Promise<void>;
  setRaceStatus: (state: RaceState, label?: string | null) => Promise<void>;
  acknowledgeAlert: () => void;
  updateProfile: (
    id: string,
    patch: Partial<Pick<Profile, "role" | "callsign" | "display_name">>
  ) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;

  createTrack: (name: string) => Promise<number | null>;
  updateTrack: (
    id: number,
    patch: Partial<Pick<Track, "name" | "image_url" | "aspect" | "path" | "closed">>
  ) => Promise<void>;
  deleteTrack: (id: number) => Promise<void>;
  setActiveTrack: (id: number) => Promise<void>;
  uploadTrackImage: (file: File) => Promise<string | null>;
  addMarker: (trackId: number, name: string, pt: MapPoint) => Promise<void>;
  updateMarker: (
    id: number,
    patch: Partial<Pick<MapMarker, "name" | "x" | "y">>
  ) => Promise<void>;
  deleteMarker: (id: number) => Promise<void>;
}

const OpsContext = createContext<OpsApi | null>(null);

export function useOps() {
  const ctx = useContext(OpsContext);
  if (!ctx) throw new Error("useOps must be used inside <OpsProvider>");
  return ctx;
}

/** Non-closed first, then newest first. */
function sortCalls(calls: Call[]) {
  return [...calls].sort((a, b) => {
    const aClosed = a.status === "closed" ? 1 : 0;
    const bClosed = b.status === "closed" ? 1 : 0;
    if (aClosed !== bClosed) return aClosed - bClosed;
    return b.id - a.id;
  });
}

/** Tracks and pins are picked from a list, so alphabetical is the useful order. */
function sortByName<T extends { name: string }>(list: T[]) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}

function upsert<T>(list: T[], row: T, match: (x: T) => boolean) {
  const i = list.findIndex(match);
  if (i === -1) return [...list, row];
  const next = [...list];
  next[i] = row;
  return next;
}

export function OpsProvider({
  userId,
  initialProfile,
  children,
}: {
  userId: string;
  initialProfile: Profile;
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<OpsState>({
    ready: false,
    connection: "connecting",
    me: initialProfile,
    calls: [],
    profiles: [],
    callUnits: [],
    race: null,
    tracks: [],
    mapMarkers: [],
    activeTrackId: null,
    alert: null,
    toast: null,
  });

  // Mirror of the latest state for callbacks that need to read it without
  // taking `state` as a dependency and re-creating themselves every render.
  const stateRef = useRef(state);
  stateRef.current = state;

  const patch = useCallback(
    (fn: (s: OpsState) => Partial<OpsState>) =>
      setState((s) => ({ ...s, ...fn(s) })),
    []
  );

  const fail = useCallback(
    (message: string) => patch(() => ({ toast: message })),
    [patch]
  );

  // --- initial load -------------------------------------------------------
  const load = useCallback(async () => {
    const [
      callsRes,
      profilesRes,
      unitsRes,
      raceRes,
      tracksRes,
      markersRes,
      mapConfigRes,
    ] = await Promise.all([
      // The board and the incident log both read from this one fetch. 1000 is
      // also PostgREST's default ceiling — see README.md on archiving old calls.
      supabase
        .from("calls")
        .select("*")
        .order("id", { ascending: false })
        .limit(1000),
      supabase.from("profiles").select("*"),
      supabase.from("call_units").select("*"),
      supabase.from("race_status").select("*").eq("id", 1).maybeSingle(),
      supabase.from("tracks").select("*").order("name"),
      supabase.from("map_markers").select("*").order("name"),
      supabase.from("map_config").select("*").eq("id", 1).maybeSingle(),
    ]);

    const err = callsRes.error || profilesRes.error || unitsRes.error;
    if (err) {
      patch(() => ({ ready: true, toast: `Could not load data: ${err.message}` }));
      return;
    }

    const profiles = (profilesRes.data ?? []) as Profile[];
    const tracks = (tracksRes.data ?? []) as Track[];
    const config = mapConfigRes.data as MapConfig | null;

    // The board still works without the map and the race banner, so these are
    // not fatal — but failing silently means the first symptom is a confusing
    // error halfway through drawing a track. Say it out loud instead.
    const schemaErr =
      raceRes.error || tracksRes.error || markersRes.error || mapConfigRes.error;

    patch((s) => ({
      ready: true,
      toast: schemaErr
        ? "Database is out of date — run supabase/schema.sql in the Supabase SQL editor. Map and race status are off until then."
        : s.toast,
      calls: sortCalls((callsRes.data ?? []) as Call[]),
      profiles,
      callUnits: (unitsRes.data ?? []) as CallUnit[],
      race: (raceRes.data as RaceStatus | null) ?? s.race,
      tracks,
      mapMarkers: (markersRes.data ?? []) as MapMarker[],
      // Nobody has picked an active circuit yet? Fall back to the only one there
      // is, so a fresh server still dispatches off the map somebody just drew.
      activeTrackId: config?.active_track_id ?? tracks[0]?.id ?? null,
      me: profiles.find((p) => p.id === userId) ?? initialProfile,
    }));
  }, [supabase, patch, userId, initialProfile]);

  // Assignments this client made itself. A dispatcher who puts themselves on a
  // call already knows about it — no reason to blast them with the alert tone.
  const selfAssigned = useRef(new Set<string>());

  // --- one channel for the whole app --------------------------------------
  useEffect(() => {
    load();

    const channel: RealtimeChannel = supabase
      .channel("ops-board")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calls" },
        (payload) => {
          setState((s) => {
            if (payload.eventType === "DELETE") {
              const gone = (payload.old as Call).id;
              return { ...s, calls: s.calls.filter((c) => c.id !== gone) };
            }
            const row = payload.new as Call;
            return {
              ...s,
              calls: sortCalls(upsert(s.calls, row, (c) => c.id === row.id)),
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "call_units" },
        (payload) => {
          setState((s) => {
            if (payload.eventType === "DELETE") {
              const old = payload.old as CallUnit;
              return {
                ...s,
                callUnits: s.callUnits.filter(
                  (cu) =>
                    !(
                      cu.call_id === old.call_id &&
                      cu.profile_id === old.profile_id
                    )
                ),
              };
            }
            const row = payload.new as CallUnit;
            const key = `${row.call_id}:${row.profile_id}`;

            // Only realtime INSERTs raise the alert — never `load()`, or every
            // refresh would re-announce a call the unit is already working.
            const mine =
              payload.eventType === "INSERT" &&
              row.profile_id === userId &&
              !selfAssigned.current.delete(key);

            return {
              ...s,
              callUnits: upsert(
                s.callUnits,
                row,
                (cu) =>
                  cu.call_id === row.call_id && cu.profile_id === row.profile_id
              ),
              alert: mine ? { callId: row.call_id, at: Date.now() } : s.alert,
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        (payload) => {
          setState((s) => {
            if (payload.eventType === "DELETE") {
              const gone = (payload.old as Profile).id;
              return {
                ...s,
                profiles: s.profiles.filter((p) => p.id !== gone),
              };
            }
            const row = payload.new as Profile;
            return {
              ...s,
              profiles: upsert(s.profiles, row, (p) => p.id === row.id),
              me: row.id === userId ? row : s.me,
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "race_status" },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const row = payload.new as RaceStatus;
          setState((s) => ({ ...s, race: row }));
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tracks" },
        (payload) => {
          setState((s) => {
            if (payload.eventType === "DELETE") {
              const gone = (payload.old as Track).id;
              return {
                ...s,
                tracks: s.tracks.filter((t) => t.id !== gone),
                mapMarkers: s.mapMarkers.filter((m) => m.track_id !== gone),
              };
            }
            const row = payload.new as Track;
            return {
              ...s,
              tracks: sortByName(upsert(s.tracks, row, (t) => t.id === row.id)),
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_config" },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const row = payload.new as MapConfig;
          setState((s) => ({ ...s, activeTrackId: row.active_track_id }));
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_markers" },
        (payload) => {
          setState((s) => {
            if (payload.eventType === "DELETE") {
              const gone = (payload.old as MapMarker).id;
              return {
                ...s,
                mapMarkers: s.mapMarkers.filter((m) => m.id !== gone),
              };
            }
            const row = payload.new as MapMarker;
            return {
              ...s,
              mapMarkers: sortByName(
                upsert(s.mapMarkers, row, (m) => m.id === row.id)
              ),
            };
          });
        }
      )
      .subscribe((status) => {
        patch(() => ({
          connection:
            status === "SUBSCRIBED"
              ? "live"
              : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
                ? "down"
                : "connecting",
        }));
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, load, patch, userId]);

  // Coming back to a phone that was asleep: the socket may have missed events,
  // so re-sync from the database rather than trusting stale local state.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [load]);

  // --- "still here" heartbeat ---------------------------------------------
  // Own row, own write — RLS allows nothing else. Deliberately on its own table
  // so it does not fire a profiles UPDATE (and a re-render for everybody) every
  // ten seconds.
  useEffect(() => {
    const beat = () =>
      supabase
        .from("unit_presence")
        .upsert({ profile_id: userId, last_seen_at: new Date().toISOString() });

    beat();
    const id = setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [supabase, userId]);

  // --- presence: take people off duty when they disappear -------------------
  // `beforeunload` is the obvious answer and the wrong one — it never fires on
  // iOS, on a crash, or when the signal drops. Presence rides on the WebSocket
  // itself, so all four of those look the same to it: the socket goes, a leave
  // event arrives.
  useEffect(() => {
    const channel = supabase.channel("ops-presence", {
      config: { presence: { key: userId } },
    });
    const pending = new Map<string, ReturnType<typeof setTimeout>>();

    const onlineKeys = () => Object.keys(channel.presenceState());

    // Every client sees the same leave event, and all of them would fire the
    // same write. Lowest id still online is the one that does it.
    const imTheReaper = () => {
      const keys = onlineKeys().sort();
      return keys.length > 0 && keys[0] === userId;
    };

    const reap = async (key: string) => {
      pending.delete(key);
      if (onlineKeys().includes(key)) return; // came back inside the grace period
      if (!imTheReaper()) return;
      await supabase.rpc("mark_unit_off_duty", { target: key });
    };

    // Catches whoever presence could not: the last client on the server closing
    // its tab leaves nobody behind to notice. Whoever shows up next sweeps.
    const sweep = () => supabase.rpc("reap_stale_units");

    channel
      .on("presence", { event: "join" }, ({ key }: { key: string }) => {
        const timer = pending.get(key);
        if (timer) {
          clearTimeout(timer);
          pending.delete(key);
        }
      })
      .on("presence", { event: "leave" }, ({ key }: { key: string }) => {
        if (key === userId || pending.has(key)) return;
        pending.set(key, setTimeout(() => reap(key), PRESENCE_GRACE_MS));
      })
      .subscribe(async (status) => {
        if (status !== "SUBSCRIBED") return;
        await channel.track({ online_at: new Date().toISOString() });
        sweep();
      });

    const sweeper = setInterval(() => {
      if (imTheReaper()) sweep();
    }, SWEEP_MS);

    // Nudge the socket shut on the way out so the others hear about it now
    // rather than when the connection times out. Best effort — the presence
    // leave arrives either way.
    const onPageHide = () => {
      channel.untrack();
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.removeEventListener("pagehide", onPageHide);
      clearInterval(sweeper);
      pending.forEach(clearTimeout);
      pending.clear();
      supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  // --- mutations ----------------------------------------------------------
  // Each one patches local state first so the UI reacts on the same frame as
  // the tap, then reconciles with whatever the database (and its triggers)
  // actually did. On failure we re-read rather than trying to unwind by hand.

  const tempId = useRef(-1);

  const createCall = useCallback<OpsApi["createCall"]>(
    async ({ incident_type, location, point, notes, unitIds = [] }) => {
      const placeholderId = tempId.current--;
      const now = new Date().toISOString();
      const where = {
        location_x: point?.x ?? null,
        location_y: point?.y ?? null,
        track_id: point ? stateRef.current.activeTrackId : null,
      };

      setState((s) => ({
        ...s,
        calls: sortCalls([
          {
            id: placeholderId,
            incident_type,
            location,
            ...where,
            status: "open",
            notes: notes ?? null,
            created_by: userId,
            created_at: now,
            updated_at: now,
            closed_at: null,
          },
          ...s.calls,
        ]),
      }));

      const { data, error } = await supabase
        .from("calls")
        .insert({
          incident_type,
          location,
          ...where,
          notes: notes ?? null,
          created_by: userId,
        })
        .select()
        .single();

      if (error || !data) {
        setState((s) => ({
          ...s,
          calls: s.calls.filter((c) => c.id !== placeholderId),
          toast: `Could not create call: ${error?.message ?? "unknown error"}`,
        }));
        return null;
      }

      const real = data as Call;
      setState((s) => ({
        ...s,
        calls: sortCalls([
          real,
          ...s.calls.filter((c) => c.id !== placeholderId && c.id !== real.id),
        ]),
      }));

      if (unitIds.length) {
        const { error: assignError } = await supabase
          .from("call_units")
          .insert(unitIds.map((id) => ({ call_id: real.id, profile_id: id })));
        if (assignError) fail(`Call #${real.id} created, but units failed to attach.`);
        else await load();
      }

      return real.id;
    },
    [supabase, userId, fail, load]
  );

  const setCallStatus = useCallback<OpsApi["setCallStatus"]>(
    async (callId, status) => {
      setState((s) => ({
        ...s,
        calls: sortCalls(
          s.calls.map((c) => (c.id === callId ? { ...c, status } : c))
        ),
      }));

      const { error } = await supabase
        .from("calls")
        .update({ status })
        .eq("id", callId);

      if (error) {
        fail(`Could not update call #${callId}.`);
        await load();
      } else if (status === "closed") {
        // The close trigger frees every unit on the call; pull the new statuses.
        await load();
      }
    },
    [supabase, fail, load]
  );

  const updateCall = useCallback<OpsApi["updateCall"]>(
    async (callId, changes) => {
      setState((s) => ({
        ...s,
        calls: s.calls.map((c) => (c.id === callId ? { ...c, ...changes } : c)),
      }));

      const { error } = await supabase
        .from("calls")
        .update(changes)
        .eq("id", callId);
      if (error) {
        fail(`Could not update call #${callId}.`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  const assignUnit = useCallback<OpsApi["assignUnit"]>(
    async (callId, profileId) => {
      selfAssigned.current.add(`${callId}:${profileId}`);

      setState((s) => ({
        ...s,
        callUnits: upsert(
          s.callUnits,
          {
            call_id: callId,
            profile_id: profileId,
            assigned_at: new Date().toISOString(),
          },
          (cu) => cu.call_id === callId && cu.profile_id === profileId
        ),
        profiles: s.profiles.map((p) =>
          p.id === profileId
            ? { ...p, duty_status: "dispatched", current_call_id: callId }
            : p
        ),
      }));

      const { error } = await supabase
        .from("call_units")
        .insert({ call_id: callId, profile_id: profileId });
      if (error) {
        fail("Could not assign that unit.");
        await load();
      }
    },
    [supabase, fail, load]
  );

  const unassignUnit = useCallback<OpsApi["unassignUnit"]>(
    async (callId, profileId) => {
      setState((s) => ({
        ...s,
        callUnits: s.callUnits.filter(
          (cu) => !(cu.call_id === callId && cu.profile_id === profileId)
        ),
      }));

      const { error } = await supabase
        .from("call_units")
        .delete()
        .eq("call_id", callId)
        .eq("profile_id", profileId);

      // The unassign trigger decides whether the unit goes Available or moves
      // to another open call, so read the answer back instead of guessing.
      if (error) fail("Could not clear that unit.");
      await load();
    },
    [supabase, fail, load]
  );

  const setMyDuty = useCallback<OpsApi["setMyDuty"]>(
    async (status) => {
      setState((s) => ({
        ...s,
        me: s.me ? { ...s.me, duty_status: status } : s.me,
        profiles: s.profiles.map((p) =>
          p.id === userId ? { ...p, duty_status: status } : p
        ),
      }));

      const { error } = await supabase
        .from("profiles")
        .update({ duty_status: status })
        .eq("id", userId);
      if (error) {
        fail("Could not change your duty status.");
        await load();
      }
    },
    [supabase, userId, fail, load]
  );

  const setRaceStatus = useCallback<OpsApi["setRaceStatus"]>(
    async (raceState, label) => {
      // Leaving `label` out of the patch keeps whatever session name is already
      // set — flipping the flag mid-race shouldn't wipe it.
      const changes: Partial<RaceStatus> = { state: raceState, updated_by: userId };
      if (label !== undefined) changes.label = label?.trim() || null;

      setState((s) => ({
        ...s,
        race: s.race
          ? { ...s.race, ...changes, updated_at: new Date().toISOString() }
          : s.race,
      }));

      const { error } = await supabase
        .from("race_status")
        .update(changes)
        .eq("id", 1);
      if (error) {
        fail("Could not change the race status.");
        await load();
      }
    },
    [supabase, userId, fail, load]
  );

  // --- the map ------------------------------------------------------------
  // Tracks are edited a handful of times a season, so these stay simple: write,
  // then let realtime bring the row back. Only the ones the editor drags around
  // (markers) patch locally first.

  const createTrack = useCallback<OpsApi["createTrack"]>(
    async (name) => {
      const { data, error } = await supabase
        .from("tracks")
        .insert({ name: name.trim() || "New track", created_by: userId })
        .select()
        .single();

      if (error || !data) {
        fail(`Could not create that track: ${error?.message ?? "unknown error"}`);
        return null;
      }

      const row = data as Track;
      setState((s) => ({
        ...s,
        tracks: sortByName(upsert(s.tracks, row, (t) => t.id === row.id)),
        // First track on a fresh server becomes the one everybody dispatches on.
        activeTrackId: s.activeTrackId ?? row.id,
      }));
      return row.id;
    },
    [supabase, userId, fail]
  );

  const updateTrack = useCallback<OpsApi["updateTrack"]>(
    async (id, changes) => {
      setState((s) => ({
        ...s,
        tracks: sortByName(
          s.tracks.map((t) => (t.id === id ? { ...t, ...changes } : t))
        ),
      }));

      const { error } = await supabase.from("tracks").update(changes).eq("id", id);
      if (error) {
        fail(`Could not save the track: ${error.message}`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  const deleteTrack = useCallback<OpsApi["deleteTrack"]>(
    async (id) => {
      setState((s) => ({
        ...s,
        tracks: s.tracks.filter((t) => t.id !== id),
        mapMarkers: s.mapMarkers.filter((m) => m.track_id !== id),
        activeTrackId: s.activeTrackId === id ? null : s.activeTrackId,
      }));

      const { error } = await supabase.from("tracks").delete().eq("id", id);
      if (error) {
        fail(`Could not delete that track: ${error.message}`);
      }
      // The pins went with it (on delete cascade) and map_config may have been
      // nulled out by the same constraint, so read the truth back.
      await load();
    },
    [supabase, fail, load]
  );

  const setActiveTrack = useCallback<OpsApi["setActiveTrack"]>(
    async (id) => {
      setState((s) => ({ ...s, activeTrackId: id }));

      const { error } = await supabase
        .from("map_config")
        .update({ active_track_id: id, updated_by: userId })
        .eq("id", 1);
      if (error) {
        fail("Could not switch the active track.");
        await load();
      }
    },
    [supabase, userId, fail, load]
  );

  const uploadTrackImage = useCallback<OpsApi["uploadTrackImage"]>(
    async (file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      // New name every time: a fresh URL sidesteps every cache between here and
      // the phone that still has last season's map.
      const path = `track-${Date.now()}.${ext}`;

      const { error } = await supabase.storage
        .from(MAP_BUCKET)
        .upload(path, file, { cacheControl: "31536000", upsert: true });

      if (error) {
        fail(`Upload failed: ${error.message}. Paste an image URL instead.`);
        return null;
      }

      return supabase.storage.from(MAP_BUCKET).getPublicUrl(path).data.publicUrl;
    },
    [supabase, fail]
  );

  const addMarker = useCallback<OpsApi["addMarker"]>(
    async (trackId, name, pt) => {
      const { data, error } = await supabase
        .from("map_markers")
        .insert({
          track_id: trackId,
          name: name.trim(),
          x: pt.x,
          y: pt.y,
          created_by: userId,
        })
        .select()
        .single();

      if (error || !data) {
        fail(`Could not add that marker: ${error?.message ?? "unknown error"}`);
        return;
      }

      const row = data as MapMarker;
      setState((s) => ({
        ...s,
        mapMarkers: sortByName(upsert(s.mapMarkers, row, (m) => m.id === row.id)),
      }));
    },
    [supabase, userId, fail]
  );

  const updateMarker = useCallback<OpsApi["updateMarker"]>(
    async (id, changes) => {
      setState((s) => ({
        ...s,
        mapMarkers: sortByName(
          s.mapMarkers.map((m) => (m.id === id ? { ...m, ...changes } : m))
        ),
      }));

      const { error } = await supabase
        .from("map_markers")
        .update(changes)
        .eq("id", id);
      if (error) {
        fail(`Could not save that marker: ${error.message}`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  const deleteMarker = useCallback<OpsApi["deleteMarker"]>(
    async (id) => {
      setState((s) => ({
        ...s,
        mapMarkers: s.mapMarkers.filter((m) => m.id !== id),
      }));

      const { error } = await supabase.from("map_markers").delete().eq("id", id);
      if (error) {
        fail(`Could not remove that marker: ${error.message}`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  const updateProfile = useCallback<OpsApi["updateProfile"]>(
    async (id, changes) => {
      setState((s) => ({
        ...s,
        profiles: s.profiles.map((p) =>
          p.id === id ? { ...p, ...changes } : p
        ),
      }));

      const { error } = await supabase
        .from("profiles")
        .update(changes)
        .eq("id", id);
      if (error) {
        fail(`Could not update that user: ${error.message}`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  const deleteProfile = useCallback<OpsApi["deleteProfile"]>(
    async (id) => {
      setState((s) => ({
        ...s,
        profiles: s.profiles.filter((p) => p.id !== id),
      }));

      const { error } = await supabase.from("profiles").delete().eq("id", id);
      if (error) {
        fail(`Could not remove that user: ${error.message}`);
        await load();
      }
    },
    [supabase, fail, load]
  );

  // --- derived ------------------------------------------------------------
  const value = useMemo<OpsApi>(() => {
    const byId = new Map(state.profiles.map((p) => [p.id, p]));
    const tracksById = new Map(state.tracks.map((t) => [t.id, t]));

    return {
      ...state,
      canDispatch: canDispatch(state.me?.role),
      canSetRaceStatus: canSetRaceStatus(state.me?.role),
      activeCalls: state.calls.filter((c) => c.status !== "closed"),
      closedCalls: state.calls.filter((c) => c.status === "closed"),
      profileById: (id) => byId.get(id),
      unitsOnCall: (callId) =>
        state.callUnits
          .filter((cu) => cu.call_id === callId)
          .map((cu) => byId.get(cu.profile_id))
          .filter((p): p is Profile => Boolean(p)),
      dismissToast: () => patch(() => ({ toast: null })),
      activeTrack:
        (state.activeTrackId !== null
          ? tracksById.get(state.activeTrackId)
          : undefined) ?? null,
      trackById: (id) => (id === null ? undefined : tracksById.get(id)),
      markersForTrack: (trackId) =>
        trackId === null
          ? []
          : state.mapMarkers.filter((m) => m.track_id === trackId),
      acknowledgeAlert: () => patch(() => ({ alert: null })),
      createTrack,
      updateTrack,
      deleteTrack,
      setActiveTrack,
      uploadTrackImage,
      addMarker,
      updateMarker,
      deleteMarker,
      createCall,
      setCallStatus,
      updateCall,
      assignUnit,
      unassignUnit,
      setMyDuty,
      setRaceStatus,
      updateProfile,
      deleteProfile,
    };
  }, [
    state,
    patch,
    createCall,
    setCallStatus,
    updateCall,
    assignUnit,
    unassignUnit,
    setMyDuty,
    setRaceStatus,
    updateProfile,
    deleteProfile,
    createTrack,
    updateTrack,
    deleteTrack,
    setActiveTrack,
    uploadTrackImage,
    addMarker,
    updateMarker,
    deleteMarker,
  ]);

  return <OpsContext.Provider value={value}>{children}</OpsContext.Provider>;
}
