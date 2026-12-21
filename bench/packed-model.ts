import { readPacked } from './local-asset';
import { readModel } from './packed';

export const hasOfflineLM = true;
export const openStore = () => readModel(readPacked());
