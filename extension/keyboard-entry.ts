import { readField } from './fields';
import { showFieldKeyboard } from './keyboard';
import { startFieldSession } from './session';

const field = readField(document);
if (field && document.hasFocus()) showFieldKeyboard(field, startFieldSession());
