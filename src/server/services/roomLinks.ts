import { randomInt } from 'node:crypto';

export interface GuestLink {
  name: string;
  link: string;
  warning?: string;
}

export interface ObsSource {
  name: string;
  link: string;
}

export interface Room {
  room: string;
  password: string;
  director: string;
  guests: GuestLink[];
  externalGuest: GuestLink;
  obsSources: ObsSource[];
  screenShare: { guestLink: string; obsLink: string; warning?: string };
}

const VDO = 'https://vdo.ninja';

// URL-encode everything — matches the script's `enc()` helper.
function enc(value: string): string {
  return encodeURIComponent(value);
}

function randomFrom(alphabet: string, len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    // randomInt is CSPRNG-backed and unbiased (no modulo skew).
    out += alphabet[randomInt(alphabet.length)];
  }
  return out;
}

const HEX = '0123456789abcdef';
const PASSWORD_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

// `bumbleLive` + 4 random hex chars — same scheme the session's random
// generation used. Alphanumeric only, eliminating the VDO.Ninja room-name
// validation failure mode (e.g. hyphens) entirely.
export function generateRoomName(): string {
  return `bumbleLive${randomFrom(HEX, 4)}`;
}

export function generatePassword(): string {
  return randomFrom(PASSWORD_ALPHABET, 12);
}

export const GUEST_NAMES = ['Nico', 'Sebi', 'Chris'] as const;

export function guestLink(room: string, password: string, name: string): string {
  // `&autostart` makes VDO.Ninja skip its "Join Room with Camera / Screenshare"
  // chooser and the START step, joining as soon as the camera is ready. The
  // screen-share slot must keep the chooser, or autostart would grab the camera.
  // `&effects` surfaces the Digital Video Effects picker in the video settings,
  // so each person can enable "Blurred background" manually after joining; it
  // does not force an effect on its own.
  const autostartAndEffects = name === 'Screen' ? '' : '&autostart&effects';
  return `${VDO}/?room=${enc(room)}&password=${enc(password)}&push=${name}Cam&label=${name}${autostartAndEffects}`;
}

export function obsViewLink(room: string, password: string, push: string): string {
  return `${VDO}/?view=${push}&solo&room=${enc(room)}&password=${enc(password)}`;
}

export function buildLinks(room: string, password: string): Room {
  const sharedWarning =
    "Do NOT use the director page's own INVITE A GUEST link — it assigns a random push id, not the fixed one OBS watches. Send this link to the guest manually. This link enables VDO.Ninja's Digital Video Effects picker: after joining, open the gear/video settings and choose \"Blurred background\" (effect 3) if you want to blur your background — it is not forced. Do NOT pick the experimental \"Blurred background 2\" (effect 13); most browsers do not support it.";
  return {
    room,
    password,
    director: `${VDO}/?director=${enc(room)}&password=${enc(password)}&scenerestore`,
    guests: GUEST_NAMES.map((name) => ({
      name,
      link: guestLink(room, password, name),
      warning: sharedWarning,
    })),
    externalGuest: {
      name: 'Guest',
      link: guestLink(room, password, 'Guest'),
      warning: `${sharedWarning} This is the external interview guest slot — leave it unused if no extra person joins.`,
    },
    obsSources: [...GUEST_NAMES.map((name) => ({
      name,
      link: obsViewLink(room, password, `${name}Cam`),
    })), {
      name: 'Guest',
      link: obsViewLink(room, password, 'GuestCam'),
    }],
    screenShare: {
      guestLink: `${VDO}/?room=${enc(room)}&password=${enc(password)}&push=ScreenShare&label=Screen`,
      obsLink: obsViewLink(room, password, 'ScreenShare'),
      warning:
        'Screen share: opens a SECOND browser tab, the camera tab stays open. Keep this slot unused until a screen share is needed.',
    },
  };
}
