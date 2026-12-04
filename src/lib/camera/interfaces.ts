/**
 * The read-only surface that Field_Chat and the haunt engine use. Everything else in
 * `src/lib/camera` is internal to Site_Camera.
 *
 * Field_Chat reads these Store fields: `cameraStage`, `stageTimes`, `firstVisitTime`,
 * `sequenceStartTime` and `takeoverTime`. It writes `luisGone` (once, when Luis has gone silent)
 * and each value of `beatSignals` (once, with the time at which Luis typed the last line of the
 * beat `walk` or `who`). Site_Camera watches those three fields and reacts on its own.
 */
export { subscribeStageReached } from "./stageMachine";
export { hurryForVisitor } from "./timers";
export type { CameraStage } from "./stageMachine";
export type { BeatSignals, StageTimeKey } from "./storeSlice";
