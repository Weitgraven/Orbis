import tauri from '../src-tauri/tauri.conf.json';

/** The display name lives in one place: productName in src-tauri/tauri.conf.json. */
export const APP_NAME = tauri.productName;
