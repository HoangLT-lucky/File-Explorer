import type { Location } from '../features/explorer-model';
import { displayPath } from '../features/file-format';
export const maxSearchLocations = 16;
export const locationKey = (v: Location) => JSON.stringify(v.path ?? v.label);
export const locationTitle = (v: Location) => (v.path ? displayPath(v.path) : v.label);
export const distinctLocations = (locations: Location[]) => [
  ...new Map(locations.map((v) => [locationKey(v), v])).values(),
];
