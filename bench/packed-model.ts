import { readPacked } from './local-asset';
import { readMinimal } from '../tools/minimal-model';
import { readModel } from './packed';

export const hasOfflineLM = true;
export const openStore = () => process.env.NEGAR_LOCAL_MODEL === 'minimal'
  ? { ...readModel(readMinimal()), preferDialogue: true } : readModel(readPacked());
