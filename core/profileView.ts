// API projection, not a row stored in the database. A null count means that
// the viewer is not authorized to see it, not that there are zero relations.
import type { Profile } from './types';
export type ProfileView = Omit<Profile,'counts'> & {
  counts: Omit<Profile['counts'],'friends'> & { friends: number | null };
};
