export const ARC = Math.PI * 2;
export const START = 0.08;
export const FIRST = 0.4;
export const LAST = ARC - 0.52;
export const LOOK_AHEAD = 0.2;
export const FAREWELL = 0.955;
export const stationAngle = (index, count) =>
  FIRST + (index * (LAST - FIRST)) / Math.max(1, count - 1);
export const stationProgress = (index, count) =>
  Math.max(
    0,
    Math.min(FAREWELL, (stationAngle(index, count) - LOOK_AHEAD - START) / ARC),
  );
export const currentStation = (progress, count) =>
  Math.max(
    0,
    Math.min(
      count - 1,
      Math.round(
        ((START + ARC * progress + LOOK_AHEAD - FIRST) / (LAST - FIRST)) *
          (count - 1),
      ),
    ),
  );
