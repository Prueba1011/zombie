import { store } from "@/lib/state/store";
import { STATION_OVERRIDES } from "@/story/camera/overridesCopy";

/**
 * Camera stage 5 only: S7 reports again, in red, with a live value of 36.8, and S6 shows its
 * inlet residue. The Stations table renders these entries. The "Under review" pill of S6 stays
 * with the parent inquiry flag, so the S6 entry sets a status and no live value.
 */
export function applyStationOverrides(): void {
  store.update((draft) => {
    draft.stationOverrides.S7 = {
      ...draft.stationOverrides.S7,
      status: { text: STATION_OVERRIDES.s7Status, red: true },
      liveValue: { text: STATION_OVERRIDES.s7LiveValue, red: true },
    };
    draft.stationOverrides.S6 = {
      ...draft.stationOverrides.S6,
      status: { text: STATION_OVERRIDES.s6Status, red: true },
    };
  });
}
