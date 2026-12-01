import 'server-only';

/** Games in the Reiya Hub catalog (universe ID, name), kept in step with the app's src/data/catalog.ts. */
const HUB_GAMES: [string, string][] = [["10178802449","+1 Mine Per Click"],["10502841145","Anime Astral Simulator"],["10708913337","Anime Dice"],["7882829745","Anime Eternal"],["7613921865","Anime Expedition"],["8469926548","Anime Fight"],["9774981774","Anime Re:Rangers X"],["7074860883","Arise Crossover"],["111958650","Arsenal"],["8220767002","Bee Garden"],["994732206","Blox Fruits"],["5803093656","Blue Heater 2"],["10039338037","Build a Ring Farm"],["10265803948","Build a Soccer Team"],["8066283370","Build a Zoo"],["7541395924","Build An Island"],["8820222330","Dig and Hatch a Brainrot"],["7468338447","Dig to Earth's CORE"],["7546582051","Dungeon Heroes"],["9826885587","Evomon"],["8328640632","Farm It"],["6701277882","Fish It"],["9509842868","Garden Horizons"],["10200395747","Grow a Garden 2"],["5995470825","Hypershot"],["9529182643","Levelbound"],["66654135","Murder Mystery 2"],["3317771874","Pet Simulator 99"],["8316902627","Plants Vs Brainrots"],["5595353122","Project Slayers 2"],["8662243497","Raft 101 Survival"],["6867859535","RE:XL"],["7094518649","Restaurant Tycoon 3"],["6035872082","Rivals"],["9970645639","Run a Restaurant"],["9792947201","Slime RNG"],["9073775318","Slime Seas"],["9802644580","Summon Heroes"],["4093155512","Swordburst 3"],["10629695169","Tap Simulator Reborn"],["7671049560","The Forge"],["10766972131","Throw Food For Animals"],["10006104044","Wizard Alchemy"],["985731078","World Zero"]];

export interface GameThumb { id: string; name: string; url: string }

/** Real Roblox thumbnails for the Hub games, refreshed daily. Empty if Roblox cannot be reached. */
export async function hubThumbnails(): Promise<GameThumb[]> {
  try {
    const ids = HUB_GAMES.map(([id]) => id).join(',');
    const response = await fetch(
      'https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=' + ids +
        '&countPerUniverse=1&defaults=true&size=768x432&format=Webp&isCircular=false',
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) },
    );
    if (!response.ok) return [];
    const body = await response.json() as { data?: { universeId?: number; thumbnails?: { state?: string; imageUrl?: string }[] }[] };
    const names = new Map(HUB_GAMES);
    return (body.data ?? []).flatMap(entry => {
      const thumb = entry.thumbnails?.[0];
      const id = String(entry.universeId ?? '');
      const url = thumb?.imageUrl ?? '';
      if (thumb?.state !== 'Completed' || !names.has(id) || !url.startsWith('https://tr.rbxcdn.com/')) return [];
      return [{ id, name: names.get(id)!, url }];
    });
  } catch {
    return [];
  }
}
