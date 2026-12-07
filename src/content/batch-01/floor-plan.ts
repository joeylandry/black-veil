/**
 * BV-005 — The Black Veil floor plan, and the canonical room list every Batch 01 artifact draws from.
 * Coordinates are in feet; the building is 120 ft wide (east–west) and 74 ft deep. The top edge faces
 * the harbour, the bottom edge Northern Avenue.
 *
 * Circulation: guests enter from Northern Avenue through the Front Entrance into the Grand Hall and reach
 * the public rooms by the Main Corridor. Staff enter at the Rear Service Entrance into the Service Hall,
 * which connects the Kitchen, Butler's Pantry, Dining Room and Service Staircase; the Pantry serves the
 * Principal Refreshment Bar and the Grand Ballroom by a service door. Upstairs, the Staff Corridor runs
 * from the Service Staircase to the Linen Room and the Mistress's Dressing Room, which also opens into the
 * Proprietor's Suite — the Maid's ordinary route to the Mistress's toilette and wardrobe.
 */

export type Rect = [x: number, y: number, w: number, h: number];
export type PlanRoom = { id: string; label: string; rect?: Rect; points?: [number, number][]; labelAt?: [number, number]; stairs?: "v" | "h" };
export type PlanDoor = { wall: "h" | "v"; x: number; y: number; w: number; kind?: "door" | "opening" | "double"; flip?: boolean };
export type PlanWindow = { wall: "h" | "v"; x: number; y: number; w: number };
export type PlanFloor = {
  id: string;
  name: string;
  rooms: PlanRoom[];
  doors: PlanDoor[];
  windows: PlanWindow[];
  annotations: { text: string; x: number; y: number; anchor?: "start" | "middle" | "end"; rotate?: number }[];
};
export type FloorPlanContent = { title: string; address: string; width: number; height: number; floors: PlanFloor[] };

/** Canonical room names. Staff orders and reports must use these exact labels. */
export const ROOMS = {
  grandHall: "Grand Hall",
  ballroom: "Grand Ballroom",
  diningRoom: "Dining Room",
  drawingRoom: "Drawing Room",
  conservatory: "Conservatory",
  principalBar: "Principal Refreshment Bar",
  secondaryStation: "Secondary Refreshment Station",
  pantry: "Butler's Pantry",
  kitchen: "Kitchen",
  serviceHall: "Service Hall",
  library: "Library",
  office: "Proprietor's Office",
  mainCorridor: "Main Corridor",
  mainStair: "Main Staircase",
  serviceStair: "Service Staircase",
  frontEntrance: "Front Entrance",
  rearEntrance: "Rear Service Entrance",
  suite: "Proprietor's Suite",
  dressingRoom: "Mistress's Dressing Room",
  linenRoom: "Linen Room",
  staffCorridor: "Staff Corridor",
  upperHall: "Upper Hall",
} as const;

export const floorPlan: FloorPlanContent = {
  title: "The Black Veil",
  address: "No. 118 Northern Avenue, Boston, Massachusetts",
  width: 120,
  height: 74,
  floors: [
    {
      id: "principal",
      name: "Principal Floor",
      rooms: [
        { id: "conservatory", label: ROOMS.conservatory, rect: [0, 0, 24, 30] },
        { id: "ballroom", label: ROOMS.ballroom, rect: [24, 0, 52, 30] },
        { id: "principal-bar", label: ROOMS.principalBar, rect: [76, 0, 16, 12] },
        { id: "pantry", label: ROOMS.pantry, rect: [76, 12, 16, 18] },
        { id: "kitchen", label: ROOMS.kitchen, rect: [92, 0, 28, 20] },
        { id: "service-hall", label: ROOMS.serviceHall, rect: [92, 20, 28, 10] },
        { id: "secondary-station", label: ROOMS.secondaryStation, rect: [0, 30, 24, 10] },
        { id: "main-corridor", label: ROOMS.mainCorridor, rect: [24, 30, 52, 8] },
        { id: "drawing-room", label: ROOMS.drawingRoom, rect: [0, 40, 24, 34] },
        { id: "grand-hall", label: ROOMS.grandHall, rect: [24, 38, 34, 36], labelAt: [33, 66] },
        { id: "main-stair", label: ROOMS.mainStair, rect: [44, 42, 10, 18], stairs: "v" },
        { id: "office", label: ROOMS.office, rect: [58, 38, 18, 14] },
        { id: "library", label: ROOMS.library, rect: [58, 52, 18, 22] },
        {
          id: "dining-room",
          label: ROOMS.diningRoom,
          points: [[76, 30], [106, 30], [106, 44], [120, 44], [120, 74], [76, 74]],
          labelAt: [98, 60],
        },
        { id: "service-stair", label: ROOMS.serviceStair, rect: [106, 30, 14, 14], stairs: "h" },
      ],
      doors: [
        { wall: "h", x: 37, y: 74, w: 8, kind: "double" },
        { wall: "h", x: 28, y: 38, w: 14, kind: "opening" },
        { wall: "h", x: 32, y: 30, w: 6, kind: "double" },
        { wall: "h", x: 60, y: 30, w: 6, kind: "double" },
        { wall: "h", x: 8, y: 30, w: 6, flip: true },
        { wall: "h", x: 8, y: 40, w: 5 },
        { wall: "h", x: 64, y: 38, w: 5, flip: true },
        { wall: "h", x: 64, y: 52, w: 4, flip: true },
        { wall: "h", x: 80, y: 12, w: 5 },
        { wall: "h", x: 82, y: 30, w: 5 },
        { wall: "h", x: 98, y: 20, w: 5, flip: true },
        { wall: "h", x: 95, y: 30, w: 5, flip: true },
        { wall: "h", x: 109, y: 30, w: 6, kind: "opening" },
        { wall: "v", x: 24, y: 9, w: 10, kind: "double" },
        { wall: "v", x: 24, y: 31, w: 6, kind: "opening" },
        { wall: "v", x: 24, y: 53, w: 6 },
        { wall: "v", x: 58, y: 62, w: 5, flip: true },
        { wall: "v", x: 76, y: 31, w: 6, flip: true },
        { wall: "v", x: 76, y: 3, w: 7, kind: "opening" },
        { wall: "v", x: 76, y: 19, w: 4, flip: true },
        { wall: "v", x: 92, y: 22, w: 5 },
        { wall: "v", x: 120, y: 22, w: 6, flip: true },
      ],
      windows: [
        { wall: "h", x: 3, y: 0, w: 18 },
        { wall: "h", x: 28, y: 0, w: 8 },
        { wall: "h", x: 40, y: 0, w: 8 },
        { wall: "h", x: 52, y: 0, w: 8 },
        { wall: "h", x: 64, y: 0, w: 8 },
        { wall: "h", x: 98, y: 0, w: 6 },
        { wall: "h", x: 110, y: 0, w: 6 },
        { wall: "h", x: 5, y: 74, w: 14 },
        { wall: "h", x: 62, y: 74, w: 10 },
        { wall: "h", x: 82, y: 74, w: 10 },
        { wall: "h", x: 100, y: 74, w: 14 },
        { wall: "v", x: 0, y: 4, w: 22 },
        { wall: "v", x: 0, y: 48, w: 18 },
        { wall: "v", x: 120, y: 6, w: 8 },
        { wall: "v", x: 120, y: 50, w: 20 },
      ],
      annotations: [
        { text: "Harbour Frontage", x: 60, y: -4.5, anchor: "middle" },
        { text: "Northern Avenue", x: 60, y: 84.5, anchor: "middle" },
        { text: ROOMS.frontEntrance, x: 41, y: 79, anchor: "middle" },
        { text: ROOMS.rearEntrance, x: 122.6, y: 25, anchor: "middle", rotate: 90 },
      ],
    },
    {
      id: "upper",
      name: "Upper Floor",
      rooms: [
        { id: "suite", label: ROOMS.suite, rect: [0, 0, 30, 40] },
        { id: "dressing-room", label: ROOMS.dressingRoom, rect: [30, 8, 16, 22] },
        { id: "guest-1", label: "Guest Bedroom I", rect: [46, 8, 20, 22] },
        { id: "guest-2", label: "Guest Bedroom II", rect: [66, 8, 20, 22] },
        { id: "linen-room", label: ROOMS.linenRoom, rect: [86, 8, 20, 22] },
        {
          id: "staff-corridor",
          label: ROOMS.staffCorridor,
          points: [[30, 0], [120, 0], [120, 30], [106, 30], [106, 8], [30, 8]],
          labelAt: [68, 4.6],
        },
        { id: "service-stair", label: ROOMS.serviceStair, rect: [106, 30, 14, 14], stairs: "h" },
        {
          id: "upper-hall",
          label: ROOMS.upperHall,
          points: [[30, 30], [106, 30], [106, 40], [58, 40], [58, 74], [40, 74], [40, 40], [30, 40]],
          labelAt: [80, 35.6],
        },
        { id: "main-stair", label: ROOMS.mainStair, rect: [44, 42, 10, 18], stairs: "v" },
        { id: "guest-3", label: "Guest Bedroom III", rect: [0, 40, 40, 34] },
        { id: "guest-4", label: "Guest Bedroom IV", rect: [58, 40, 30, 34] },
        {
          id: "guest-5",
          label: "Guest Bedroom V",
          points: [[88, 40], [106, 40], [106, 44], [120, 44], [120, 74], [88, 74]],
          labelAt: [104, 60],
        },
      ],
      doors: [
        { wall: "h", x: 36, y: 8, w: 4, flip: true },
        { wall: "h", x: 93, y: 8, w: 5, flip: true },
        { wall: "h", x: 52, y: 30, w: 4 },
        { wall: "h", x: 72, y: 30, w: 4 },
        { wall: "h", x: 32, y: 40, w: 4, flip: true },
        { wall: "h", x: 96, y: 40, w: 4, flip: true },
        { wall: "h", x: 109, y: 30, w: 6, kind: "opening" },
        { wall: "v", x: 30, y: 16, w: 4 },
        { wall: "v", x: 30, y: 33, w: 5 },
        { wall: "v", x: 58, y: 62, w: 4, flip: true },
        { wall: "v", x: 106, y: 32, w: 6, flip: true },
      ],
      windows: [
        { wall: "h", x: 4, y: 0, w: 8 },
        { wall: "h", x: 16, y: 0, w: 10 },
        { wall: "h", x: 60, y: 0, w: 6 },
        { wall: "h", x: 90, y: 0, w: 6 },
        { wall: "h", x: 6, y: 74, w: 28 },
        { wall: "h", x: 44, y: 74, w: 10 },
        { wall: "h", x: 64, y: 74, w: 18 },
        { wall: "h", x: 94, y: 74, w: 20 },
        { wall: "v", x: 0, y: 8, w: 24 },
        { wall: "v", x: 0, y: 48, w: 18 },
        { wall: "v", x: 120, y: 50, w: 18 },
      ],
      annotations: [
        { text: "Harbour Frontage", x: 60, y: -4.5, anchor: "middle" },
        { text: "Northern Avenue", x: 60, y: 84.5, anchor: "middle" },
      ],
    },
  ],
};
