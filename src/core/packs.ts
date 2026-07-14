import { benchmarkOutlier } from './detectors/us/benchmarkOutlier';
import { duplicateLines } from './detectors/us/duplicateLines';
import { mathError } from './detectors/us/mathError';
import { nonItemized } from './detectors/us/nonItemized';
import { unbundling } from './detectors/us/unbundling';
import type { Detector } from './types';

export const usPack: Detector[] = [
  duplicateLines,
  mathError,
  nonItemized,
  benchmarkOutlier,
  unbundling,
];
