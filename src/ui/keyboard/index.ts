/** Wiederverwendbare persische Bildschirmtastatur: Layout, Darstellung, Hooks. */
export { VirtualKeyboard, type VirtualKeyboardLabels, type VirtualKeyboardProps } from './VirtualKeyboard';
export { useKeyFlash, useTextInsertion } from './hooks';
export { BASE_LAYER, SHIFT_LAYER, handlePhysicalKey, physicalToPersian, type KeyDef, type PhysicalKeyHandlers } from './layout';
