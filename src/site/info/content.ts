import type { InfoLang } from './config';
import type { InfoContent } from './types';
import { de } from './content/de';
import { en } from './content/en';
import { fa } from './content/fa';

export const CONTENT_INFO: Record<InfoLang, InfoContent> = { fa, en, de };
