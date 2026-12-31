import 'cesium/Build/Cesium/Widgets/CesiumWidget/CesiumWidget.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { parseSettings, STORAGE_KEY } from './settings';
import { showStyle, stylesLoaded } from './ui/style';

showStyle(parseSettings(localStorage.getItem(STORAGE_KEY)).layout);
// The globe takes its size from the page, so the page is styled first.
void stylesLoaded.then(() => createRoot(document.getElementById('root')!).render(<App />));
