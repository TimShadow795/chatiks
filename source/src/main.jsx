import { createRoot } from 'react-dom/client';
import { getCurrentWindow } from '@tauri-apps/api/window';
import Chat from './Chat.jsx';
import Settings from './Settings.jsx';
import '@fontsource/rubik';
import '@fontsource/montserrat';
import '@fontsource/russo-one';
import '@fontsource/lobster';
import '@fontsource/caveat';
import '@fontsource/jetbrains-mono';
import '@fontsource/pixelify-sans';
import '@fontsource/press-start-2p';
import './style.css';
import './effects.css';

createRoot(document.getElementById('root')).render(getCurrentWindow().label === 'settings' ? <Settings /> : <Chat />);
