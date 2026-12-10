import { describe, expect, it } from 'vitest';
import { buildLinks } from '../services/roomLinks.js';
import { buildSceneCollection, buildSceneCollectionJson, sceneCollectionFilename } from '../routes/sceneCollection.js';

interface SceneSource {
  name: string;
  id?: string;
  settings?: { url?: string; reroute_audio?: boolean };
}

describe('scene-collection transform', () => {
  const room = buildLinks('bumbleLive1a2b', 'abcdef123456');
  const data = buildSceneCollection(room) as unknown as {
    scene_order: { name: string }[];
    sources: SceneSource[];
    current_scene: string;
  };

  it('is valid JSON on the wire and keeps the 10 restructured scenes', () => {
    const parsed = JSON.parse(buildSceneCollectionJson(room)) as {
      scene_order: { name: string }[];
      sources: SceneSource[];
    };
    expect(parsed.scene_order.map((s) => s.name)).toEqual([
      '01 Starting',
      '02 All hosts',
      '03 Hosts plus Guest',
      '04 Hosts plus Screen',
      '05 Focus Nico',
      '06 Focus Sebi',
      '07 Focus Chris',
      '08 Focus Guest',
      '09 Break',
      '10 End',
    ]);
    const sceneNames = parsed.sources
      .filter((s) => s.id === 'scene')
      .map((s) => s.name);
    expect(parsed.scene_order.map((s) => s.name)).toEqual(sceneNames);
  });

  it('has no scene item referencing a missing source (dangling-reference check)', () => {
    const sourceNames = new Set(data.sources.map((s) => s.name));
    const scenes = data.sources.filter((s) => s.id === 'scene');
    // Explicit count so a structurally broken template cannot make this loop a no-op.
    expect(scenes).toHaveLength(10);
    for (const scene of scenes) {
      const items = scene.settings?.items as { name: string }[] | undefined;
      expect(items?.length).toBeGreaterThan(0);
      for (const item of items ?? []) {
        expect(sourceNames.has(item.name), `${scene.name} references "${item.name}"`).toBe(true);
      }
    }
  });

  it.each([
    ['Nico', 'NicoCam'],
    ['Sebi', 'SebiCam'],
    ['Chris', 'ChrisCam'],
    ['Guest', 'GuestCam'],
    ['Screen', 'ScreenShare'],
  ])('patches %s with view=%s and the generated room/password', (name, push) => {
    const url = data.sources.find((s) => s.name === name)?.settings?.url;
    expect(url).toBe(
      `https://vdo.ninja/?view=${push}&solo&room=${room.room}&password=${room.password}`,
    );
  });

  it('routes guest audio through OBS for every VDO source', () => {
    const vdoSources = data.sources.filter((s) => {
      if (!s.settings?.url) {
        return false;
      }
      // Parse instead of substring-matching: a prefix check would also accept
      // e.g. https://vdo.ninja.example.com.
      const url = new URL(s.settings.url);
      return url.protocol === 'https:' && url.hostname === 'vdo.ninja';
    });
    expect(vdoSources).toHaveLength(5);
    for (const source of vdoSources) {
      // "Control audio via OBS" off plays audio to the host's speakers instead
      // of into the mixer, so the stream/recording would be silent.
      expect(
        source.settings?.reroute_audio,
        `${source.name} must have "Control audio via OBS" enabled`,
      ).toBe(true);
    }
  });

  it('leaves overlay sources untouched', () => {
    expect(data.sources.find((s) => s.name === 'Overlay Starting')?.settings?.url).toBe(
      'file:///REPLACE_WITH_ABSOLUTE_PATH/bumble-live/overlays/starting.html',
    );
    expect(data.sources.find((s) => s.name === 'Lower Thirds')?.settings?.url).toBe(
      'file:///REPLACE_WITH_ABSOLUTE_PATH/bumble-live/overlays/lower-thirds.html',
    );
  });

  it('names the download after the room', () => {
    expect(sceneCollectionFilename(room.room)).toBe(`Bumbleflies-Live-${room.room}.json`);
  });
});
