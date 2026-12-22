import { readPacked } from './local-asset';
import { readMinimal } from '../tools/minimal-model';
import { readModel } from './packed';
import { localModelMode } from './model';

export const hasOfflineLM = true;
export const openStore = () => localModelMode() === 'minimal'
  ? { ...readModel(readMinimal()), minimal: true } : readModel(readPacked());
