// A track as the user keeps it: { name, width, points }. What comes from a
// file or from the browser's storage may hold anything, so it is looked over.
import { canBuild, LIMITS } from '../sim/check-track.js';

const LONGEST_NAME = 40;
const FURTHEST = 1000; // metres
const KIND = 'ai-racers track';

export const tidyName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME).trim() || 'Track';

const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && Math.abs(v) <= FURTHEST);

/** @returns a clean copy, or null if this is no design */
export function readDesign(value) {
  const { name, width, points } = value ?? {};
  if (typeof name !== 'string' || !Number.isFinite(width) || width < LIMITS.narrowest || width > LIMITS.widest) return null;
  if (!Array.isArray(points) || points.length < LIMITS.fewest || points.length > LIMITS.most || !points.every(isPoint) || !canBuild(points)) return null;
  return { name: tidyName(name), width, points: points.map((p) => [...p]) };
}

export const toFile = ({ name, width, points }) => `${JSON.stringify({ kind: KIND, version: 1, name, width, points })}\n`;

export function fromFile(text) {
  let value = null;
  try { value = JSON.parse(text); } catch { /* told below */ }
  const design = readDesign(value);
  if (!design) throw new Error('This file is not a track or a set of cars made with AI racers.');
  return design;
}
