import {
  CAPS,
  FIGHT,
  MACHINES,
  MELEE_REACH,
  RARITY_MULT,
  RULES,
  SIDE_BLOW,
  SKILL_MAX,
  STAR_MAX,
  STAR_STEP,
  SYNERGY,
  SYNERGY_NEED,
  TIER_LEVELS,
  TIER_SLOTS,
  heroCost,
  heroDmg,
  heroHp,
  heroStarCost,
  skillCost,
  skillMult,
} from '../../config/balance';
import { SUMMONS } from '../../data/enemies';
import { equipValue } from '../../data/equipment';
import { CLASS_INFO, ELEMENT, HERO, HEROES, RARITY } from '../../data/heroes';
import type { Cost, Element, HeroClass, HeroDef, PassiveId, Rarity, SkillKind } from '../../data/types';
import { FOES } from '../../systems/bestiary';
import { S } from '../../systems/save';
import {
  AREA,
  BLOWS,
  BOUNCE,
  CALLS,
  CHAIN_MIN,
  CHARM,
  CHILL,
  CLOUD,
  COILS,
  COVER,
  DRAIN_HEAL,
  EXECUTE,
  FEAR,
  FIELD,
  GUARD,
  HASTE_TIME,
  high,
  HOLE,
  LITANY,
  MACABRE,
  MARK,
  PACT,
  PLAGUE,
  RAIN,
  RALLY,
  SAND,
  SHRINK,
  SHURIKEN_PIERCE,
  SLEEP,
  SLOWING,
  SPRING_TIME,
  SWARM,
  TAUNT_HEAL,
  THEFT,
  TRAP_TIME,
  WARCRY_TIME,
  WARP,
  passiveNotes,
  spellNotes,
  spellText,
} from '../../systems/spells';
import { heroAvailable, heroStats, slotCount, squad, synergies } from '../../systems/stats';
import { dec, full } from '../../utils/format';
import { Block, Page, Param, Row, calc, cards, go, h, ic, kv, note, p, table, ul, when, you } from '../types';
import { BAD, GOOD, foes, n, pc, plural, price, whose } from '../words';

const sec = (v: number) => `${full(() => dec(v, 1))} s`;
const link = (l: { id: string }[], k: string) => l.map((q) => `[[${k}:${q.id}]]`).join(', ');
const CLASSES = Object.keys(CLASS_INFO) as HeroClass[];
const sum = (a: Cost, b: Cost): Cost => {
  const o: Cost = { ...a };
  for (const k of Object.keys(b) as (keyof Cost)[]) o[k] = (o[k] ?? 0) + (b[k] ?? 0);
  return o;
};

/** Un héros au sol ne se bat pas loin de son poste : il y revient d'abord. */
const FAR = `À plus de ${FIGHT.reach} points de sa place devant la porte, elle ne se bat plus : elle y revient à pied.`;
const DODGE = 'Un ennemi qui court peut y échapper, un ennemi arrêté non.';
/** Comment agit chaque sort : ce que son texte court et ses chiffres ne disent pas. */
export const SPELL: Record<SkillKind, () => string[]> = {
  bulwark: () => [
    'Le bouclier encaisse tout ce que le château devrait subir, jusqu’à épuisement.',
    'Il grandit avec la vie maximale du château et avec le niveau du sort.',
    'Relancé trop tôt, il ne s’ajoute pas à l’ancien : le plus grand des deux reste.',
  ],
  dash: () => [
    'Le trajet va jusqu’au groupe le plus serré, et un peu au-delà. Tout ce qui s’y trouve est touché une fois.',
    'Isaure se bat là où sa charge s’arrête, parfois au milieu des ennemis.',
    FAR,
  ],
  taunt: () => [
    `L’explosion part juste devant Godefroy et blesse tout à moins de ${AREA.taunt} points. Il récupère aussitôt ${pc(TAUNT_HEAL)} de sa propre vie.`,
    `Pendant ${sec(GUARD.time)}, les ennemis proches qui lui font face l’attaquent en priorité. Les volants sans arme de jet l’ignorent.`,
  ],
  pierce: () => [
    'L’onde part de Kenji et traverse tout l’écran vers la droite. Les ennemis restés derrière ne sont pas touchés.',
  ],
  arrowRain: () => [
    `Les flèches tombent du ciel, autour d’ennemis tirés au hasard, pendant ${sec(RAIN.arrowRain)}.`,
    `Chacune blesse tout ce qui est à moins de ${AREA.arrowRain} points. ${DODGE}`,
    'Plus les ennemis sont serrés, plus chaque flèche en touche.',
  ],
  volley: () => [
    'Chaque carreau traverse tous les ennemis de sa ligne.',
    'Il ignore toute l’armure : très bon contre les ennemis qui en portent une.',
  ],
  iceRain: () => [
    `Les traits tombent autour d’ennemis tirés au hasard. Chacun touche tout à moins de ${AREA.iceRain} points. ${DODGE}`,
    `Les ennemis touchés perdent ${pc(SLOWING.iceRain.k)} de vitesse pendant ${sec(SLOWING.iceRain.time)}, boss compris.`,
  ],
  fireRain: () => [
    `Les flèches tombent autour d’ennemis tirés au hasard. Chacune explose dans un rayon de ${AREA.fireRain} points. ${DODGE}`,
    'Chaque explosion enflamme aussi ce qu’elle touche.',
  ],
  fireball: () => [
    `Le météore vise le groupe le plus serré et explose dans un rayon de ${AREA.fireball} points. Il repousse les ennemis, sauf les boss.`,
    'Il enflamme tout ce qu’il touche.',
  ],
  freeze: () => ['Tous les ennemis à l’écran sont gelés. Le gel les touche avant la blessure : elle profite déjà du bonus.'],
  chain: () => [
    `L’éclair va d’un ennemi à l’autre, du plus avancé au plus lointain, puis recommence. Chaque bond garde ${pc(BOUNCE)} de la force du précédent.`,
    `Deux frappes par ennemi, et ${BLOWS.chain.n} au plus en tout. Un ennemi seul en reçoit ${CHAIN_MIN}.`,
  ],
  arcaneBlast: () => [
    `Attire d’abord les ennemis à moins de ${AREA.pull} points, puis explose dans un rayon de ${AREA.arcaneBlast} points.`,
    'Les boss ne sont pas attirés.',
  ],
  whirlwind: () => [
    `Touche tout à moins de ${AREA.whirlwind} points, ${BLOWS.whirlwind.n} fois en deux secondes. Brunhart peut avancer pendant ce temps.`,
  ],
  frenzy: () => ['Seule Ragna en profite. Elle se soigne à chaque coup porté.'],
  quake: () => [
    `L’onde frappe devant ${HERO.koru.name}, dans un rayon de ${AREA.quake} points, et repousse les ennemis. Un boss n’est ni repoussé ni étourdi.`,
  ],
  execute: () => [
    'La cible est l’ennemi à qui il reste le plus de vie au moment du sort, où qu’il soit à l’écran.',
    'Le sort transporte Ombre à côté de sa cible, et le combat continue là-bas : attention si les ennemis y sont nombreux.',
    FAR,
  ],
  poison: () => [
    `Le nuage couvre ${AREA.poison * 2} points de large, sur le groupe le plus serré, pendant ${CLOUD.time} s.`,
    `Tant qu’ils y restent, les ennemis perdent ${pc(SLOWING.poison.k)} de vitesse, boss compris.`,
    `Le poison continue ${CLOUD.after} s après la sortie du nuage.`,
  ],
  shurikens: () => [`Les shurikens partent à toutes les hauteurs. Chacun traverse jusqu’à ${SHURIKEN_PIERCE} ennemis.`],
  summonWolves: () => ['Les loups courent loin devant et mordent vite. Détail : [[invocations]].'],
  summonSpirits: () => [
    'Chaque esprit poursuit un ennemi tiré au hasard. Si cet ennemi tombe avant le choc, l’esprit est perdu.',
    'Ils profitent de tous les bonus d’invocation.',
  ],
  summonGolem: () => ['Le golem encaisse beaucoup : il retient les ennemis loin du mur. Détail : [[invocations]].'],
  heal: () => [
    'Le soin est immédiat. Il compte sur la vie **maximale**, pas sur ce qui reste.',
    'Le château et les héros au sol sont soignés. Les héros tombés et les invocations ne le sont pas.',
  ],
  regen: () => [
    'La réparation est étalée, et commence aussitôt.',
    `Pendant ${LITANY.time} s, tout ce que le château subit baisse de ${pc(LITANY.guard)}.`,
    'À lancer **avant** les gros coups, plutôt qu’après.',
  ],
  haste: () => [
    `Héros, archers, baliste, canon et invocations accélèrent pendant ${HASTE_TIME} s.`,
    `Relancé avant la fin, il repart pour ${HASTE_TIME} s, sans s’ajouter. Il accélère les **attaques**, pas la recharge des sorts.`,
  ],
  hammer: () => [
    `Le marteau tombe sur le groupe le plus serré et explose dans un rayon de ${AREA.hammer} points.`,
    'Le soin du château est le même quel que soit le nombre d’ennemis touchés.',
  ],
  judgement: () => ['Chaque ennemi à l’écran reçoit sa propre colonne, et les dégâts entiers, même s’ils sont nombreux.'],
  summonDead: () => ['Cinq squelettes alliés forment une ligne devant le mur. Détail : [[invocations]].'],
  drain: () => ['Chaque ennemi touché rend de la vie au château : plus ils sont nombreux, plus le soin est grand.'],
  spear: () => ['La lance traverse tout l’écran devant Sigrun. Redoutable contre un boss, avec son passif.'],
  dragonBreath: () => ['Le souffle avance avec Drakonis et touche tout ce qui est devant, jusqu’au bord de l’écran.'],
  kingStrike: () => [
    'Les ondes partent d’Arthéon et avancent vers la droite, sur la plus grande partie du terrain. Un ennemi en reçoit une ou deux, un gros ennemi ou un boss jusqu’à trois.',
    `Toute l’armée gagne ${pc(RALLY.k)} de cadence pendant ${RALLY.time} s.`,
  ],
  starfall: () => [
    `Les étoiles tombent autour d’ennemis tirés au hasard. Chacune explose dans un rayon de ${AREA.starfall} points. ${DODGE}`,
  ],
  thunder: () => [`Chaque ennemi à l’écran est foudroyé ${BLOWS.thunder.n} fois, à pleine force, même s’ils sont nombreux.`],
  spearWall: () => [
    `Les lances couvrent ${FIELD.spearWall.w} points devant la porte. Elles frappent toutes les ${sec(FIELD.spearWall.tick)}.`,
    `Tant qu’ils y restent, les ennemis perdent ${pc(SLOWING.spearWall.k)} de vitesse, boss compris.`,
  ],
  mirror: () => [
    `Pendant ${COVER.mirror.time} s, le château, les héros au sol et les invocations encaissent ${pc(COVER.mirror.k)} de moins.`,
    'Chaque coup reçu renvoie un éclair à son auteur, même s’il tire de loin, et même si c’est un boss.',
    'Avec l’étendard d’Éloïse ou l’égide d’Ambroise, les protections ne s’ajoutent pas : la plus forte compte.',
  ],
  glacier: () => [
    `La glace part de la porte et gagne tout l’écran, en ${BLOWS.glacier.n} vagues. Un ennemi en reçoit une ou deux, parfois trois s’il est très gros.`,
  ],
  traps: () => [
    `Les pièges se posent devant la porte et attendent ${TRAP_TIME} s. Chacun ne sert qu’une fois.`,
    'Les ennemis volants ne les déclenchent pas.',
  ],
  brambles: () => [
    `Les ronces couvrent ${FIELD.brambles.w} points de large, sur le groupe le plus serré.`,
    `Après l’étreinte, les ennemis qui y restent perdent ${pc(SLOWING.brambles.k)} de vitesse, boss compris.`,
  ],
  sandstorm: () => [
    `Une rafale toutes les ${sec(SAND.every)}, sur tous les ennemis à l’écran.`,
    `Tant qu’elle souffle, les ennemis perdent ${pc(SLOWING.sandstorm.k)} de vitesse et ${pc(SAND.miss)} de leurs coups n’atteignent personne. Les explosions et les attaques spéciales des boss, elles, passent toujours.`,
  ],
  moonbeam: () => ['Le rayon part de la porte, va jusqu’au bord de l’écran, puis revient. Il gèle à chaque passage.'],
  tidalWave: () => [
    'La vague part du château et emporte tout, jusqu’au bord de l’écran, ennemis volants compris. Un boss n’est pas repoussé.',
    `Les ennemis touchés perdent ${pc(SLOWING.tidalWave.k)} de vitesse pendant ${sec(SLOWING.tidalWave.time)}, boss compris.`,
  ],
  timeWarp: () => [
    `Tous les ennemis à l’écran sont ralentis pendant ${WARP.time} s.`,
    'Le temps gagné vaut pour les sorts de vos autres héros, pas pour celui d’Horace. Un héros tombé n’en profite pas.',
  ],
  shrink: () => [
    `Touche tout à moins de ${AREA.shrink} points du groupe le plus serré.`,
    `Pendant ${SHRINK.time} s, les ennemis rapetissés frappent ${pc(SHRINK.dmg)} moins fort et subissent ${pc(SHRINK.wound)} de dégâts en plus, d’où qu’ils viennent.`,
  ],
  fireWall: () => [
    `Le mur fait ${FIELD.fireWall.w} points de large et se dresse sur le groupe le plus serré, pendant ${FIELD.fireWall.time} s.`,
    'Plus un ennemi y reste, plus il souffre : ralentissez-le ou gelez-le dedans.',
  ],
  log: () => ['Le tronc part de Bastien et roule jusqu’au bord de l’écran. Il passe sous les ennemis qui volent haut, et manque souvent les autres volants.'],
  harpoon: () => [
    'Les trois ennemis les plus loin du château sont visés, volants compris. S’ils sont moins de trois, il y a moins de harpons.',
    'Un boss est blessé, mais reste où il est.',
  ],
  warcry: () => [
    `Pendant ${WARCRY_TIME} s, tous les dégâts de votre camp augmentent : héros, archers, machines, sorts et invocations.`,
    `Les ennemis à moins de ${AREA.warcry} points d’Ushna sont étourdis.`,
    'Avec l’étendard d’Éloïse, les deux bonus ne s’ajoutent pas : le plus fort compte.',
  ],
  fireTornado: () => ['La tornade part d’Azhar et avance jusqu’au bord de l’écran. Elle touche aussi ce qui vole.'],
  steal: () => [
    `Chaque coup prend ${pc(THEFT.k)} de ce que vaut l’ennemi, bonus d’or compris, en plus de ce qu’il paie en tombant.`,
    'Merle frappe les ennemis les plus avancés, l’un après l’autre. Elle finit là où le dernier se trouve.',
    FAR,
  ],
  mark: () => [
    'La cible est l’ennemi à qui il reste le plus de vie. Le sort transporte Nadja à côté de lui.',
    'La marque se pose juste avant le coup : il en profite déjà, et le chiffre affiché en tient compte.',
    `Pendant ${MARK.time} s, il subit ${pc(MARK.k)} de dégâts en plus, quel que soit l’attaquant. Les boss aussi.`,
    'Quand la marque passe à un autre, elle garde le temps qui lui restait.',
    FAR,
  ],
  clones: () => [
    `Les reflets attaquent au sol en [[elem:glace|glace]]. Chaque coup retire ${pc(CHILL.k)} de vitesse à l’ennemi pendant ${sec(CHILL.time)}. Détail : [[invocations]].`,
  ],
  swarm: () => [
    `Chaque abeille pique jusqu’à ${SWARM.stings} fois. Après une piqûre, elle passe à un autre ennemi proche, s’il y en a un.`,
    'Si l’ennemi visé tombe avant qu’elle arrive, la piqûre est perdue.',
    'Elles profitent de tous les bonus d’invocation.',
  ],
  charm: () => [
    `Pendant ${CHARM.time} s, les envoûtés n’attaquent plus le château : ils frappent leur voisin le plus proche.`,
    'Vos défenseurs, eux, continuent de les viser. Ils paient leur or comme les autres.',
    'La force de leurs coups vient de Mélusine, et profite des bonus d’invocation.',
  ],
  turrets: () => [
    `Chaque bobine foudroie ${COILS.targets} ennemis toutes les ${sec(COILS.every)}, à moins de ${COILS.reach} points, volants compris.`,
    'Rien ne peut les détruire. Elles profitent des bonus d’invocation, pas de ceux des machines.',
  ],
  feast: () => [
    'Les héros tombés se relèvent aussitôt, avec toute leur vie.',
    'Le soin compte sur la vie **maximale**. Les invocations n’en profitent pas.',
  ],
  manaSpring: () => [
    `Le mana revient peu à peu, pendant ${SPRING_TIME} s, en plus de la récupération habituelle.`,
    'La réserve ne dépasse jamais son maximum : lancez-la quand elle est bien entamée.',
  ],
  plague: () => [
    `Les ${PLAGUE.n} premiers malades sont dans le groupe le plus serré. Chaque malade contamine ses voisins à moins de ${PLAGUE.reach} points, tant que son mal dure.`,
    'Un ennemi n’attrape ce mal qu’une fois par sort.',
  ],
  consecrate: () => [
    `La terre bénie fait ${FIELD.consecrate.w} points de large, devant Clotaire. Elle frappe toutes les ${sec(FIELD.consecrate.tick)}.`,
    'Le soin compte sur la vie **maximale** du héros.',
  ],
  banner: () => [
    `Pendant ${COVER.banner.time} s, tous les dégâts de votre camp augmentent, et le château, les héros au sol et les invocations encaissent ${pc(COVER.banner.k)} de moins.`,
    'L’effet vaut partout, même loin de l’étendard.',
  ],
  aegis: () => [
    `Pendant ${COVER.aegis.time} s, ni le château, ni les héros au sol, ni les invocations ne perdent de vie, même face à un boss.`,
    'À la fin, la lumière tombe sur tous les ennemis à l’écran.',
  ],
  macabre: () => [
    `Pendant ${MACABRE.time} s, chaque ennemi vaincu se relève en squelette allié, ${MACABRE.n} au plus. Qui l’a vaincu n’a pas d’importance.`,
    'Détail : [[invocations]].',
  ],
  bloodPact: () => [
    `Le château perd ${pc(PACT.cost)} de la vie **qui lui reste** : ce sort ne peut pas vous faire perdre.`,
    `Pendant ${PACT.time} s, les chances s’ajoutent à celles de chaque héros, des archers, des machines et des invocations.`,
  ],
  fear: () => [
    `Les ennemis tournent le dos au château pendant ${FEAR.time} s et n’attaquent plus.`,
    'Ils reviennent ensuite : profitez-en pour tirer et laisser recharger vos sorts.',
  ],
  dragonFly: () => [
    `Le dragon va du château au bord de l’écran et lâche ${BLOWS.dragonFly.n} brasiers, répartis sur tout le trajet. Chacun explose dans un rayon de ${AREA.dragonFly} points.`,
    'Rien ne peut le blesser, et il touche aussi ce qui vole.',
  ],
  sleep: () => [
    `Pendant ${SLEEP.time} s, les ennemis ne bougent plus et n’attaquent plus. Les coups ne les réveillent pas.`,
    'La blessure passe avant le sommeil : elle ne profite pas du bonus, mais les suivantes oui.',
  ],
  blackHole: () => [
    `Attire pendant ${HOLE.time} s les ennemis à moins de ${HOLE.pull} points, et les blesse. Les boss ne sont pas attirés, mais sont blessés.`,
    `L’effondrement touche tout à moins de ${HOLE.r} points du centre.`,
  ],
};

/** Portée d'un passif : qui en profite. */
export const PASSIVE: Record<PassiveId, string> = {
  goldBonus: 'Ajoute de l’or en bataille : ennemis, primes de vague et garnison pendant votre absence.',
  castleHp: 'Augmente la vie maximale du château, donc aussi le bouclier et les soins.',
  allDmg: 'Augmente les dégâts des héros, des archers et des machines.',
  archerRate: 'Les archers du rempart tirent plus vite. Les héros archers ne sont pas concernés.',
  mana: 'Augmente la réserve de mana commune.',
  crit: 'Augmente les chances de critique des héros, des archers et des machines.',
  slow: 'Chaque attaque ralentit l’ennemi, sort compris. Deux ralentissements ne s’ajoutent pas : le plus fort compte.',
  burn: 'Chaque attaque enflamme l’ennemi. Deux brûlures ne s’ajoutent pas : la plus forte compte.',
  poisonHit: 'Chaque attaque empoisonne l’ennemi. Deux poisons ne s’ajoutent pas : le plus fort compte.',
  bossDmg: 'Augmente les dégâts de toute l’armée contre les boss.',
  regen: 'Le château se répare pendant la bataille.',
  armorBreak: `Les coups physiques de toute l’armée percent mieux l’armure. La baliste, qui en ignore déjà ${pc(MACHINES.bolt)}, n’y gagne rien tant que ces passifs n’atteignent pas plus à eux tous.`,
  rate: 'Accélère héros, archers, machines et invocations.',
  summonPower: 'Renforce toutes les invocations, y compris celles des autres héros.',
  critDmg: 'Les coups critiques de toute l’armée font plus de dégâts. Le bonus s’ajoute aux dégâts critiques de départ.',
  xp: '',
  heroHp: 'Augmente la vie de tous les héros au sol.',
  guard: 'Tous les héros au sol encaissent moins. Le château et les invocations ne sont pas concernés.',
  manaRegen: 'La réserve de mana commune remonte plus vite.',
  cooldown: 'Les sorts de tous vos héros demandent moins de recharge.',
  skillPower: 'Renforce les sorts de tous vos héros, dégâts et invocations. Les soins et les bonus y gagnent moins, ou rien.',
  machines: 'La baliste, le canon et les mines blessent davantage. Leur cadence ne change pas.',
  revive: `Un héros tombé attend moins que les ${FIGHT.fallen} secondes habituelles avant de revenir.`,
  healing: 'Renforce tous les soins du château et des héros, la réparation en continu et le bouclier d’Aldric.',
};
/** Passifs qui ne jouent qu'au moment où le héros frappe. */
const ON_HIT: PassiveId[] = ['slow', 'burn', 'poisonHit'];
/** Sorts qui n'usent pas de ce passif comme une attaque ordinaire. */
const APART: Partial<Record<SkillKind, string>> = {
  brambles: 'Ses ronces, elles, n’empoisonnent pas.',
  poison: 'Son sort laisse son propre poison, dont la force est indiquée plus haut.',
  plague: 'Son sort laisse son propre mal, dont la force est indiquée plus haut.',
  dragonBreath: 'Son sort laisse sa propre brûlure, indiquée plus haut.',
  fireWall: 'Son sort laisse sa propre brûlure, indiquée plus haut.',
};
/** Ce que le sort d'un héros au sol peut contre les ennemis qui volent trop haut pour ses coups. */
const SKY: Partial<Record<SkillKind, string>> = {
  bulwark: 'Son sort n’y change rien.',
  frenzy: 'Son sort n’y change rien.',
  warcry: 'Son sort les étourdit, sans les blesser.',
  banner: 'Son sort n’y change rien.',
  mirror: 'Sa foudre les atteint quand ils frappent.',
  summonGolem: 'Son golem non plus.',
  macabre: 'Ses squelettes non plus.',
  log: 'Son tronc passe dessous.',
  taunt: 'Son sort touche ceux qui viennent près de lui, rarement ceux qui tirent de loin.',
  whirlwind: 'Son sort touche ceux qui viennent près de lui, rarement ceux qui tirent de loin.',
  spearWall: 'Ses lances touchent ceux qui viennent au mur, pas ceux qui tirent de loin.',
};

/** Attaque de base, en mots. */
function attack(d: HeroDef): string[] {
  const o: string[] = [];
  if (d.role === 'melee') {
    o.push(`Se bat au sol, devant la porte. Peut être blessé, et revient ${FIGHT.fallen} secondes après être tombé, ou moins avec [[hero:maiwenn]].`);
    if (d.aoe)
      o.push(`Ses coups sont larges : les ennemis à moins de ${d.aoe} points de sa cible subissent ${pc(SIDE_BLOW)} des dégâts.`);
    o.push(
      `Ses coups ne montent pas au-dessus de ${MELEE_REACH} points. Hors de portée : ${high()}. ${SKY[d.skill.kind] ?? 'Son sort, lui, les touche.'}`,
    );
  } else {
    o.push('Tire depuis les tours, sur toute la largeur du champ de bataille. Là-haut, rien ne peut blesser un héros.');
    if ((d.multi ?? 1) > 1)
      o.push(
        d.pierce
          ? `Lance ${d.multi} projectiles à chaque attaque, côte à côte, vers le même ennemi.`
          : `Lance ${d.multi} projectiles à chaque attaque, sur des ennemis différents quand il y en a.`,
      );
    if (d.pierce) o.push(`Chaque projectile traverse jusqu’à ${d.pierce} ennemis en ligne.`);
    if (d.aoe) o.push(`Ses tirs explosent dans un rayon de ${d.aoe} points.`);
    o.push('Deux boss peuvent quand même gêner son tir, l’un en l’étourdissant, l’autre en le ralentissant : [[boss-attaques]].');
  }
  return o;
}
/** À quoi sert ce héros : une idée par héros, tirée de ses chiffres. */
const HINT: Record<string, string> = {
  aldric: 'Gardez son bouclier pour le moment où le boss atteint le mur, ou pour l’alerte « Le rempart va céder ! ».',
  isaure: 'Son passif sert à toute l’armée. Il rapporte davantage avec des dégâts critiques élevés : pensez à Kenji, à Kage ou à Vespera.',
  godefroy: 'Le plus solide des héros épiques : il attire les coups pendant que les tours tirent.',
  kenji: 'À associer à des chances de critique : Isaure, Ombre, Tarek, Yuki ou deux assassins.',
  elwyn: 'Utile du début à la fin si vos archers sont votre force principale.',
  gaspard: 'Son sort ignore entièrement l’armure : gardez-le pour les ennemis et les boss qui en portent une.',
  maelys: 'Ralentir les ennemis, c’est donner plus de temps à toute l’armée.',
  pyra: 'Sa brûlure bloque la régénération des ennemis qui en ont une.',
  ignis: 'Attendez que les ennemis se regroupent devant le mur avant de lancer le météore.',
  nivea: 'Lancez son gel juste avant vos plus gros sorts : les ennemis gelés encaissent davantage.',
  voltar: 'Ses éclairs partent par deux, et son passif aide tous les lanceurs de sorts.',
  mirabel: 'Son sort regroupe les ennemis : enchaînez aussitôt avec un autre sort de zone.',
  brunhart: 'À garder en place quand vous rejouez des vagues pour l’or.',
  ragna: 'Sa frénésie vaut mieux contre un ennemi solide que contre une petite bande.',
  koru: 'Son étourdissement donne du répit au mur : gardez-le pour le moment où les ennemis s’y pressent.',
  ombre: `Son sort vise l’ennemi à qui il reste le plus de vie. Gardez-le pour un gros ennemi isolé, déjà descendu sous ${pc(EXECUTE)} : il le tue alors net.`,
  vipere: 'Le nuage est bien plus efficace devant le mur, là où les ennemis s’arrêtent.',
  kage: 'À l’abri dans les tours, comme Yuki : à deux, ils activent la synergie des assassins sans exposer personne.',
  sylvan: 'Les loups interceptent les ennemis avant le mur, et la réparation compte toute la bataille.',
  zahra: 'À placer avec d’autres invocateurs : son passif les renforce tous.',
  gromm: 'Son golem retient les ennemis et son passif perce les armures : un héros pour deux problèmes.',
  celeste: 'Le soin le plus fiable : gardez toujours de quoi payer son sort en mana.',
  anselme: 'Lancez la litanie quand les ennemis arrivent au mur, pas quand il s’écroule.',
  fauvel:
    'Plus votre armée est forte, plus son chant rapporte. Lancez-le quand les ennemis sont nombreux : il accélère les attaques, pas les sorts.',
  auguste: 'Attaque et soin dans le même sort : un bon choix quand il ne reste qu’un poste.',
  seraphine: `Avec un autre paladin, la synergie retire ${pc(SYNERGY.paladin)} à tout ce que subit le château.`,
  mortis: 'Son bonus d’or est le plus grand de tous les héros.',
  morwen: `Contre une foule, son sort soigne beaucoup : dix ennemis touchés rendent ${pc(DRAIN_HEAL * 10)} de la vie du château.`,
  sigrun: 'Son passif et sa lance font merveille contre les boss, et ses coups restent forts le reste du temps.',
  drakonis: 'Peu efficace contre les ennemis qui résistent au feu : regardez la vague avant de le placer.',
  artheon: 'Son passif et sa cadence profitent à tous : il vaut plus que ses seuls dégâts.',
  astraea: 'Le plus grand bonus de mana, et un sort qui couvre tout le champ de bataille.',
  odrak: 'Le plus grand bonus contre les boss, et toute l’armée en profite.',
  tancrede: 'Lancez ses lances quand les ennemis arrivent à la porte : elles ne vont pas les chercher.',
  mahaut: 'Plus les ennemis sont nombreux à frapper, plus sa foudre répond. Attendez la mêlée.',
  hjalmor: 'Il gèle tout l’écran, et un ennemi gelé encaisse davantage : enchaînez avec un gros sort.',
  colin: 'Posez ses pièges avant que les ennemis arrivent : ils attendent sagement leur proie.',
  rosaline: 'Ses ronces clouent un groupe sur place. Le moment parfait pour un météore.',
  tarek: 'Ses carreaux traversent quatre ennemis. Gardez sa tempête pour soulager le mur.',
  selenia: 'Avec Elwyn et Colin, elle fait des archers du rempart une vraie armée.',
  ondine: 'Repousser, c’est gagner du temps. Gardez sa vague pour quand le mur est cerné.',
  horace: 'Il vaut surtout par les autres : placez-le avec vos plus gros lanceurs de sorts, et lancez-le juste après eux.',
  ravenna: 'Rapetissez d’abord, frappez ensuite : toute l’armée profite des blessures en plus.',
  cendrine: 'Son mur de flammes empêche les ennemis de se régénérer tant qu’ils brûlent.',
  bastien: 'Son passif renforce le château, et son tronc nettoie le sol.',
  neree: 'Attendez que toute la vague soit arrivée : ses harpons vont alors chercher les tireurs et les soigneurs restés loin derrière.',
  ushna: 'Lancez ses tambours juste avant vos sorts d’attaque : ils comptent pour eux aussi.',
  azhar: 'Rapide et large, il excelle contre les foules. Son passif renforce tous les sorts.',
  merle: 'Parfaite pour rejouer des vagues : son sort et son passif remplissent le coffre.',
  nadja: 'Marquez le boss, puis faites donner tout le monde.',
  yuki: 'Elle reste à l’abri dans les tours pendant que ses reflets se battent au sol.',
  aurel: 'Ses abeilles coûtent peu et trouvent toujours une cible. Il répare aussi le mur.',
  melusine: 'Les plus gros ennemis deviennent vos meilleurs alliés, le temps d’une chanson.',
  ozwald: 'Avec une baliste et un canon bien améliorés, son passif vaut de l’or.',
  maiwenn: 'Gardez son festin pour le moment où un héros vient de tomber.',
  liora: 'Une équipe qui lance beaucoup de sorts manque vite de mana : elle y remédie.',
  corbin: 'Son mal se propage mieux quand les ennemis sont serrés. Attendez qu’ils se regroupent.',
  clotaire: `Lancez son sort quand la mêlée se bat près de lui : la terre bénie la soigne pendant ${FIELD.consecrate.time} s.`,
  eloise: 'Son étendard sert à la fois à attaquer et à tenir. Un bon choix dans toutes les équipes.',
  ambroise: 'Gardez son égide pour la pire attaque d’un boss : elle ne laisse rien passer.',
  ossian: 'Lancez-le quand une foule va tomber : chaque vaincu devient un soldat.',
  vespera: 'Son sort et son passif vont ensemble. Ajoutez Ombre, Isaure, Yuki ou Tarek pour aller plus loin.',
  ailis: 'Son cri vide les abords du mur. Le répit idéal avant un soin.',
  vaelis: 'Son dragon couvre presque tout le terrain, et son passif compte contre chaque boss.',
  zephyrine: 'Endormez, puis frappez avec tout ce que vous avez : rien ne les réveillera.',
  umbriel: 'Il rassemble les ennemis au même endroit : tous vos sorts de zone en profitent.',
};

/** Héros dont le sort ne dépend pas de leurs dégâts, avec Ragna. */
const SLOW = ['aldric', 'celeste', 'anselme', 'maiwenn', 'fauvel', 'ushna', 'eloise', 'vespera', 'liora', 'horace'];
/** Curseurs communs aux simulateurs de héros. */
const level = (v: number): Param => ({ label: 'Niveau', min: 1, max: 300, value: v, steps: [1, 10] });
const starsParam = (v: number): Param => ({ label: 'Étoiles', min: 0, max: STAR_MAX, value: v });
const skillParam = (v: number): Param => ({ label: 'Niveau du sort', min: 1, max: SKILL_MAX, value: v, steps: [1, 10] });

const heroPage = (d: HeroDef): Page => ({
  id: 'hero:' + d.id,
  name: d.name,
  pic: { atlas: 'faces', frame: d.id, slot: d.rarity },
  sub: d.title,
  words: `héros ${CLASS_INFO[d.cls].name} ${RARITY[d.rarity].name} ${ELEMENT[d.element].name} ${d.skill.name} ${d.role === 'melee' ? 'mêlée sol' : 'distance tour'}`,
  group: CLASS_INFO[d.cls].name,
  blocks: () => {
    const st = S().heroes[d.id],
      hs = heroStats(d.id),
      mates = HEROES.filter((q) => q.cls === d.cls && q !== d),
      good = FOES.filter((e) => e.weak === d.element),
      bad = FOES.filter((e) => e.resist === d.element),
      on = S().slots.slice(0, slotCount()).includes(d.id);
    return [
      {
        k: 'art',
        hero: d.id,
        l: [
          ['Classe', `[[cls:${d.cls}]]`],
          ['Rareté', `[[raretes|${RARITY[d.rarity].name}]]`],
          ['Élément', `[[elem:${d.element}]]`],
          ['Place', d.role === 'melee' ? '[[heros-combat#sol|Au sol]]' : '[[heros-combat#tours|Dans les tours]]'],
          ['Disponible', d.unlockWave <= 1 ? 'Dès le début' : `Vague ${d.unlockWave - 1} gagnée`],
          ['Prix', price(d.cost)],
        ],
      },
      p(`« ${d.lore} »`),
      you(
        ...((st
          ? [
              ['Recruté', on ? 'Oui, en poste' : 'Oui, sans poste', GOOD],
              ['Niveau', `${st.lvl}, ${plural(st.stars, 'étoile')}, sort niveau ${st.skill}`],
            ]
          : [
              [
                'Recruté',
                heroAvailable(d) ? 'Pas encore : disponible dès maintenant' : `Pas encore : gagnez la vague ${d.unlockWave - 1}`,
                BAD,
              ],
            ]) as Row[]),
        ['Dégâts', n(hs.dmg)],
        ['Cadence', `${full(() => dec(hs.rate, 2))} attaque${hs.rate >= 2 ? 's' : ''} par seconde`],
        ...((d.role === 'melee' ? [['Vie', n(hs.hp)]] : []) as Row[]),
        ['Critique', `${pc(hs.crit)}, pour ${pc(hs.critDmg)} des dégâts`],
        ['Puissance', n(hs.power)],
      ),
      go('heros', st ? 'Ouvrir sa fiche' : 'Ouvrir le menu Héros', d.id),
      note(HINT[d.id]),

      h('Attaque', 'attaque', 'arms'),
      ul(...attack(d)),
      { k: 'stage', unit: d.id, env: 'prairie' },

      h(`Sort : ${d.skill.name}`, 'sort', 'book'),
      p(d.skill.desc),
      kv([
        ['Prix', `${d.skill.mana} de [[mana]]`],
        ['Recharge', st ? `${sec(hs.cd)} chez vous` : sec(hs.cd)],
        ['Effet chez vous', full(() => spellText(hs))],
      ]),
      ul(...full(() => spellNotes(hs)), ...SPELL[d.skill.kind]()),

      h('Passif', 'passif', 'up_hero'),
      p(`**${d.passive}.** ${PASSIVE[d.passiveId]}`),
      ...when(passiveNotes(hs).length, ul(...passiveNotes(hs))),
      p(
        `${
          ON_HIT.includes(d.passiveId)
            ? `Il agit quand ce héros frappe${d.role === 'melee' ? ' : plus rien tant qu’il est à terre' : ''}. ${APART[d.skill.kind] ?? ''}`
            : `Il agit tant que ce héros est **en poste** sur le château${d.role === 'melee' ? ', même s’il tombe pendant la bataille' : ''}.`
        } ${['burn', 'poisonHit'].includes(d.passiveId) ? 'Sa part du coup ne change pas, mais elle se calcule sur les dégâts du héros : elle grandit avec son niveau et ses étoiles.' : 'Il ne dépend ni de son niveau ni de ses étoiles.'}`,
      ),

      h('Contre qui ?', 'contre', 'boss'),
      kv([
        ['Efficace contre', good.length ? foes(good) : 'Aucun ennemi n’y est faible', GOOD],
        ['Peu efficace contre', bad.length ? foes(bad) : 'Aucun ennemi n’y résiste', BAD],
      ]),
      ...when(
        d.element === 'physique',
        p(
          `L’[[armure]] réduit aussi ses coups, et les ennemis [[traits#ghost|spectraux]] en esquivent une partie.${d.skill.kind === 'volley' ? ' Son sort, lui, ignore l’armure.' : ''}`,
        ),
      ),
      ...when(
        d.skill.kind in CALLS && !SUMMONS[CALLS[d.skill.kind as keyof typeof CALLS].kind].elem,
        p('Ce tableau vaut pour ses propres coups. Ses invocations frappent toujours en [[elem:arcane|arcane]].'),
      ),

      h('Synergie', 'synergie', CLASS_INFO[d.cls].icon),
      p(`${CLASS_INFO[d.cls].synergy}. Avec : ${link(mates, 'hero')}.`),

      h('Simulateur', 'simulateur', 'stats'),
      p('Vos améliorations, talents, synergies et l’équipement du héros sont comptés.'),
      calc([level(st?.lvl ?? 1), starsParam(st?.stars ?? 0), skillParam(st?.skill ?? 1)], ([l, e, k]) => {
        const q = heroStats(d.id, undefined, 0, 0, { lvl: l, stars: e, skill: k }),
          from = st?.lvl ?? 1,
          sfrom = st?.skill ?? 1;
        let cost: Cost = {};
        for (let i = from; i < l; i++) cost = sum(cost, heroCost(i, d.rarity));
        for (let i = st?.stars ?? 0; i < e; i++) cost = sum(cost, heroStarCost(i, d.rarity));
        for (let i = sfrom; i < k; i++) cost = sum(cost, skillCost(i, d.rarity));
        return [
          kv([
            ['Dégâts', n(q.dmg)],
            ...((d.role === 'melee' ? [['Vie', n(q.hp)]] : []) as Row[]),
            [d.skill.name, full(() => spellText(q))],
            ['Puissance', n(q.power)],
            ['Prix total depuis votre niveau', Object.keys(cost).length ? price(cost) : 'Rien'],
          ]),
          ...when(
            e > 0 && l < e * STAR_STEP,
            note(`Dans le jeu, ${plural(e, 'étoile')} demande d’abord le niveau ${e * STAR_STEP}.`, 'lock'),
          ),
        ];
      }),
    ];
  },
});

export const HEROES_PAGES: Page[] = [
  {
    id: 'recruter',
    name: 'Recruter des héros',
    pic: ic('helmet'),
    sub: 'Qui, quand, et à quel prix.',
    words: 'acheter débloquer nouveau héros liste prix',
    blocks: () => [
      p(
        'Le menu **Héros** les montre tous. Un héros devient disponible quand vous avez repoussé la vague qui précède la sienne. Il reste alors à le payer, une seule fois : il est à vous pour toujours.',
      ),
      you(['Héros recrutés', `${Object.keys(S().heroes).length} / ${HEROES.length}`]),
      table(
        ['Héros', 'Classe', 'Après la vague', 'Prix'],
        [...HEROES]
          .sort((a, b) => a.unlockWave - b.unlockWave)
          .map((d) => [
            `[[hero:${d.id}]]`,
            CLASS_INFO[d.cls].name,
            d.unlockWave <= 1 ? 'Départ' : String(d.unlockWave - 1),
            S().heroes[d.id] ? 'Recruté' : price(d.cost),
          ]),
        [0.24, 0.24, 0.18, 0.34],
      ),
      ul(
        'Un héros recruté prend tout de suite un poste libre, s’il y en a un.',
        'Un héros sans poste ne se bat pas, et son passif ne compte pas.',
        'Dans le menu Héros, les boutons ronds du haut n’affichent qu’une classe à la fois.',
      ),
      go('heros', 'Ouvrir le menu Héros'),
    ],
  },
  {
    id: 'placer',
    name: 'Placer ses héros',
    pic: ic('up_tower'),
    sub: 'Les postes de garde du château.',
    words: 'poste slot emplacement équipe formation retirer remplacer changer',
    blocks: () => [
      you(
        ['Postes occupés', `${squad().length} / ${slotCount()}`],
        [
          'Synergies actives',
          synergies()
            .map((c) => `[[cls:${c}]]`)
            .join(', ') || 'Aucune',
        ],
      ),
      h('Depuis le château'),
      p(
        'Touchez un poste. La liste de vos héros s’ouvre : touchez celui que vous voulez y mettre. S’il est déjà ailleurs, les deux échangent leurs places.',
      ),
      h('Depuis la fiche d’un héros'),
      p('« Placer sur le château » l’envoie au premier poste libre. Si tout est plein, touchez ensuite le poste à remplacer.'),
      h('Retirer un héros'),
      p(
        'Touchez son poste, puis « Libérer la place ». Sa fiche a aussi un bouton « Retirer du château ». L’équipe se change au camp, jamais pendant une bataille, et il faut au moins un héros en poste pour partir au combat.',
      ),
      h('Combien de postes ?'),
      table(
        ['Niveau du château', 'Postes'],
        TIER_LEVELS.filter((_, i) => !i || TIER_SLOTS[i] !== TIER_SLOTS[i - 1]).map((l) => [
          `${l}`,
          String(TIER_SLOTS[TIER_LEVELS.indexOf(l)]),
        ]),
        [0.6, 0.4],
      ),
      h('L’ordre compte-t-il ?'),
      ul(
        'Au sol, un peu : le premier héros de mêlée garde la porte, chaque suivant se place plus en avant. Le dernier reçoit donc les premiers coups : mettez-y le plus solide.',
        'Dans les tours, non : tous tirent partout.',
        'Pour les sorts, oui : leurs cases suivent l’ordre des postes, et les [[sorts-auto|sorts automatiques]] aussi.',
      ),
      h('Bien choisir'),
      ul(
        'Deux héros d’une même classe activent une [[synergies|synergie]].',
        'Gardez au moins un héros au sol pour retenir les ennemis, et un soin.',
        'Regardez les [[faiblesses]] de la prochaine vague.',
      ),
    ],
  },
  {
    id: 'niveaux',
    name: 'Monter de niveau',
    pic: ic('xp'),
    sub: 'Plus de dégâts et plus de vie, contre de l’or.',
    words: 'xp expérience améliorer héros niveau maximum',
    blocks: () => [
      p(
        'Les héros ne gagnent pas d’expérience au combat. Un niveau s’achète avec de l’[[res:gold|or]], et il n’y a **pas de niveau maximum**.',
      ),
      ul(
        'Maintenez le bouton pour acheter en série.',
        'Le prix dépend de la rareté : un héros rare coûte plus cher, mais frappe plus fort.',
      ),
      calc(
        [
          { label: 'Rareté', options: Object.values(RARITY).map((r) => r.name), value: 0 },
          { ...level(10), label: 'Niveau' } as Param,
        ],
        ([r, l]) => {
          const q = Object.keys(RARITY)[r] as Rarity;
          let g = 0;
          for (let i = 1; i < l; i++) g += heroCost(i, q).gold!;
          return [
            kv([
              ['Dégâts, par rapport au niveau 1', `×${full(() => dec(heroDmg(1, l, 0, q) / heroDmg(1, 1, 0, q), 2))}`],
              ['Vie, par rapport au niveau 1', `×${full(() => dec(heroHp(1, l, 0, q) / heroHp(1, 1, 0, q), 2))}`],
              [`Prix du niveau ${l + 1}`, price(heroCost(l, q))],
              ['Total depuis le niveau 1', g ? `${n(g)} or` : 'Rien'],
            ]),
          ];
        },
      ),
      cards('etoiles', 'sort-niveaux', 'comparer'),
    ],
  },
  {
    id: 'etoiles',
    name: 'Les étoiles',
    pic: ic('stardust'),
    sub: 'La promotion des héros, cinq fois au plus.',
    words: 'promotion promouvoir étoile évolution héros',
    blocks: () => [
      p(
        `Tous les ${STAR_STEP} niveaux, un héros peut être **promu** : il gagne une étoile. Il y en a ${STAR_MAX} au plus. Le bouton est sur sa fiche.`,
      ),
      table(
        ['Étoile', 'Niveau requis', 'Dégâts', 'Vie'],
        Array.from({ length: STAR_MAX }, (_, i) => [
          `${i + 1}`,
          String((i + 1) * STAR_STEP),
          `+${pc(heroDmg(1, 1, i + 1, 'commun') / heroDmg(1, 1, 0, 'commun') - 1)}`,
          `+${pc(heroHp(1, 1, i + 1, 'commun') / heroHp(1, 1, 0, 'commun') - 1)}`,
        ]),
        [0.2, 0.3, 0.25, 0.25],
      ),
      p('Les pourcentages se comptent par rapport au même héros sans étoile. Le héros garde son niveau.'),
      h('Le prix, selon la rareté'),
      table(
        ['Rareté', ...Array.from({ length: STAR_MAX }, (_, i) => `${i + 1}`)],
        (Object.keys(RARITY) as Rarity[]).map((r) => [
          RARITY[r].name,
          ...Array.from({ length: STAR_MAX }, (_, i) => {
            const c = heroStarCost(i, r);
            return `${n(c.stardust!)} / ${n(c.crystals!)}`;
          }),
        ]),
        [0.25, 0.15, 0.15, 0.15, 0.15, 0.15],
      ),
      p('Dans chaque case : [[res:stardust]], puis [[res:crystals]].'),
      note('La poussière d’étoile est rare : promouvez d’abord les héros que vous gardez en poste.', 'stardust'),
    ],
  },
  {
    id: 'comparer',
    name: 'Comparer et classer les héros',
    pic: ic('stats'),
    sub: 'Deux héros côte à côte, puis tous, à niveau égal.',
    words: 'meilleur héros classement tier list comparateur puissance',
    blocks: () => {
      const own = HEROES.filter((d) => S().heroes[d.id]),
        names = HEROES.map((d) => d.name),
        stats = (i: number, l: number, e: number, k: number) =>
          heroStats(HEROES[i].id, undefined, 0, 0, { lvl: l, stars: e, skill: k });
      return [
        h('Face à face', 'face', 'arms'),
        calc(
          [
            { label: 'Premier héros', options: names, value: HEROES.indexOf(own[0]) },
            { label: 'Second héros', options: names, value: HEROES.indexOf(own[1] ?? HERO.elwyn) },
            level(20),
            starsParam(2),
            skillParam(5),
          ],
          ([a, b, l, e, k]) => {
            const x = stats(a, l, e, k),
              y = stats(b, l, e, k),
              line = (t: string, f: (q: typeof x) => string): string[] => [t, f(x), f(y)];
            return [
              table(
                ['', `[[hero:${HEROES[a].id}]]`, `[[hero:${HEROES[b].id}]]`],
                [
                  line('Puissance', (q) => n(q.power)),
                  line('Dégâts par coup', (q) => n(q.dmg)),
                  line('Attaques par seconde', (q) => full(() => dec(q.rate, 2))),
                  line('Dégâts par seconde', (q) => n(q.dps)),
                  line('Vie', (q) => (q.def.role === 'melee' ? n(q.hp) : 'À l’abri')),
                  line('Élément', (q) => `[[elem:${q.def.element}]]`),
                  line('Sort', (q) => full(() => spellText(q))),
                  line('Recharge', (q) => sec(q.cd)),
                  line('Mana', (q) => String(q.def.skill.mana)),
                ],
                [0.3, 0.35, 0.35],
              ),
            ];
          },
        ),
        h('Le classement', 'classement', 'trophy'),
        p('Par puissance, tous au même niveau. Vos bonus et leurs équipements actuels sont comptés.'),
        calc([level(20), starsParam(2), skillParam(5)], ([l, e, k]) => [
          table(
            ['Rang', 'Héros', 'Puissance', 'Dégâts par seconde'],
            HEROES.map((_, i) => stats(i, l, e, k))
              .sort((a, b) => b.power - a.power)
              .map((q, i) => [`${i + 1}`, `[[hero:${q.def.id}]]`, n(q.power), n(q.dps)]),
            [0.14, 0.32, 0.24, 0.3],
          ),
        ]),
        note(
          'La puissance ne dit pas tout. Elle compte chaque sort d’après les dégâts du héros, même un sort qui soigne ou qui protège. Elle ne compte ni le ralentissement des ennemis, ni ce que le passif d’un héros apporterait aux autres une fois en poste. Céleste est en bas du classement, et pourtant précieuse.',
        ),
      ];
    },
  },
  ...CLASSES.flatMap((c) => HEROES.filter((d) => d.cls === c).map(heroPage)),
];

// ------------------------------------------------------------------ classes
/** Vagues à gagner pour voir arriver les légendaires, dans l'ordre. */
const LATE = HEROES.filter((d) => d.cls === 'legendaire')
  .map((d) => d.unlockWave - 1)
  .sort((a, b) => a - b);
const CLASS_TEXT: Record<HeroClass, string> = {
  guerrier: 'Des combattants au sol qui frappent fort. Ils tiennent la ligne devant la porte.',
  archer: 'Des tireurs postés dans les tours. Leurs flèches touchent aussi ce qui vole.',
  mage: 'Des lanceurs de sorts à distance, aux éléments variés. Presque tous leurs tirs explosent : ils aiment les foules.',
  chevalier: 'Des combattants au sol, du mur vivant à la fine lame.',
  assassin: 'Rapides et précis. Leurs sorts visent une proie, balaient le terrain ou appellent des reflets.',
  invocateur: 'Ils font venir du renfort : loups, esprits, abeilles, golem, bobines, et même des ennemis envoûtés.',
  guerisseur: 'Presque tous soignent, réparent, accélèrent ou rendent du mana. Corbin, lui, empoisonne l’ennemi.',
  paladin: 'Des combattants au sol, d’[[elem:sacre|élément sacré]] : regardez qui le craint avant de les placer.',
  necromancien: 'Ils retournent la mort contre l’ennemi.',
  legendaire: `Parmi les plus forts de tous. Le premier arrive après la vague ${LATE[0]}, le dernier après la vague ${LATE.at(-1)}.`,
};
/** Ce que vaut vraiment la synergie, et sur quoi elle porte. */
export const SYN_TEXT: Record<HeroClass, () => string> = {
  guerrier: () =>
    `+${pc(SYNERGY.guerrier)} de dégâts pour **tous** les héros au sol, quelle que soit leur classe. Leurs sorts en profitent aussi.`,
  archer: () =>
    `+${pc(SYNERGY.archer)} de cadence pour **tous** les héros dans les tours. Les archers du rempart ne sont pas concernés.`,
  mage: () =>
    `+${pc(SYNERGY.mage)} de puissance pour les sorts de **tous** vos héros : dégâts et invocations. Le bouclier, les soins et la cadence y gagnent moins.`,
  chevalier: () => `+${pc(SYNERGY.chevalier)} de vie pour **tous** les héros au sol.`,
  assassin: () => `+${pc(SYNERGY.assassin)} de chances de critique pour **toute l’armée** : héros, archers, machines.`,
  invocateur: () => `+${pc(SYNERGY.invocateur)} de puissance pour toutes les invocations.`,
  guerisseur: () => `+${pc(SYNERGY.guerisseur)} sur tous les soins, la réparation en continu et le bouclier d’Aldric.`,
  paladin: () => `−${pc(SYNERGY.paladin)} sur tout ce que subit le château.`,
  necromancien: () => `Chaque ennemi vaincu rend ${full(() => dec(SYNERGY.necromancien, 1))} point de mana.`,
  legendaire: () => `+${pc(SYNERGY.legendaire)} de dégâts pour **toute l’armée** : héros, archers, machines.`,
};

const classPage = (c: HeroClass): Page => ({
  id: 'cls:' + c,
  name: CLASS_INFO[c].name,
  pic: ic(CLASS_INFO[c].icon),
  sub: CLASS_INFO[c].synergy + '.',
  words: 'classe synergie',
  group: 'Les dix classes',
  blocks: () => {
    const l = HEROES.filter((d) => d.cls === c),
      on = squad().filter((id) => HERO[id].cls === c).length;
    return [
      p(CLASS_TEXT[c]),
      h('Synergie', undefined, CLASS_INFO[c].icon),
      p(SYN_TEXT[c]()),
      you(
        ['En poste', `${on} / ${SYNERGY_NEED}`],
        ['Synergie', on >= SYNERGY_NEED ? 'Active' : 'Inactive', on >= SYNERGY_NEED ? GOOD : BAD],
      ),
      h(`Les ${CLASS_INFO[c].name.toLowerCase()}s`, undefined, 'helmet'),
      cards(
        ...l.map((d) => ({ to: `hero:${d.id}`, note: `${RARITY[d.rarity].name}, ${ELEMENT[d.element].name.toLowerCase()}` })),
      ),
    ];
  },
});

export const CLASS_PAGES: Page[] = [
  {
    id: 'synergies',
    name: 'Les synergies',
    pic: ic('up_tome'),
    sub: 'Deux héros d’une même classe, et un bonus s’active.',
    words: 'combinaison duo équipe bonus classe',
    blocks: () => [
      p(
        `Dès que **${SYNERGY_NEED} héros** d’une même classe sont en poste, leur synergie s’active. Un troisième n’ajoute rien : mieux vaut alors viser une autre classe.`,
      ),
      table(
        ['Classe', 'Synergie', 'Chez vous'],
        CLASSES.map((c) => {
          const k = squad().filter((id) => HERO[id].cls === c).length;
          return [`[[cls:${c}]]`, SYN_TEXT[c](), k >= SYNERGY_NEED ? 'Active' : `${k} / ${SYNERGY_NEED}`];
        }),
        [0.2, 0.62, 0.18],
      ),
      ul(
        'Toutes les synergies se cumulent entre elles.',
        `Avec ${TIER_SLOTS.at(-1)} postes, vous pouvez en avoir ${Math.floor(TIER_SLOTS.at(-1)! / SYNERGY_NEED)} à la fois.`,
        'Au camp, chaque synergie active a son rond violet en haut de l’écran, à droite du château. Touchez-le pour relire son effet.',
        'Un héros tombé compte encore : la synergie dure toute la bataille.',
      ),
      cards('placer', 'conseiller'),
    ],
  },
  ...CLASSES.map(classPage),
];

// ------------------------------------------------------------------ sorts et passifs
export const SPELL_PAGES: Page[] = [
  {
    id: 'sort-niveaux',
    name: 'Améliorer les sorts',
    pic: ic('up_tome'),
    sub: `Jusqu’au niveau ${SKILL_MAX}, avec des cristaux.`,
    words: 'niveau sort compétence cristaux puissance',
    blocks: () => [
      p(
        `Menu **Compétences**, onglet « Sorts des héros ». Chaque niveau se paie en [[res:crystals|cristaux]], jusqu’au niveau ${SKILL_MAX}.`,
      ),
      h('Ce qu’un niveau apporte'),
      ul(
        `Sorts de dégâts et invocations : +${pc(skillMult(2) - 1)} de la force de départ à chaque niveau.`,
        `Plus lentement : le bouclier d’${HERO.aldric.name}, les soins de ${HERO.celeste.name}, d’${HERO.anselme.name} et de ${HERO.maiwenn.name}, la cadence de ${HERO.fauvel.name}, la frénésie de ${HERO.ragna.name}, les dégâts en plus d’${HERO.ushna.name} et d’${HERO.eloise.name}, les critiques de ${HERO.vespera.name}, le mana de ${HERO.liora.name} et le temps gagné par ${HERO.horace.name}.`,
        `Jamais : les soins de ${HERO.godefroy.name}, d’${HERO.auguste.name}, de ${HERO.morwen.name} et de ${HERO.clotaire.name}, la cadence d’${HERO.artheon.name}, les protections, les affaiblissements, la part d’or de ${HERO.merle.name}, les durées, les distances et le nombre de projectiles.`,
        'Le prix en mana et la recharge ne changent pas.',
      ),
      calc(
        [{ label: 'Rareté du héros', options: Object.values(RARITY).map((r) => r.name), value: 0 }, skillParam(5)],
        ([r, l]) => {
          const q = Object.keys(RARITY)[r] as Rarity;
          let c = 0;
          for (let i = 1; i < l; i++) c += skillCost(i, q).crystals!;
          return [
            kv([
              ['Force d’un sort de dégâts', `×${full(() => dec(skillMult(l), 2))}`],
              ['Prix du niveau suivant', l < SKILL_MAX ? price(skillCost(l, q)) : 'Niveau maximum'],
              ['Total depuis le niveau 1', c ? `${n(c)} cristaux` : 'Rien'],
            ]),
          ];
        },
      ),
      h('Ce qui renforce aussi les sorts'),
      ul(
        'Pour les sorts de dégâts et les invocations, les **dégâts du héros** : son niveau, ses étoiles, son équipement.',
        `${SLOW.map((k) => HERO[k].name).join(', ')} et ${HERO.ragna.name} font exception : monter leur niveau ne renforce pas leur sort. C’est le niveau du **sort** qui compte, avec les bonus ci-dessous.`,
        `[[tal:t_skill]], [[col:academie]], et [[cls:mage|deux mages]] (+${pc(SYNERGY.mage)}).`,
        `Les passifs ${whose((d) => d.passiveId === 'skillPower')}, tant qu’ils sont en poste.`,
        'Les équipements qui donnent de la puissance de compétence : [[bonus-equip]].',
      ),
      go('competences', 'Ouvrir les compétences', 1),
    ],
  },
  {
    id: 'tous-les-sorts',
    name: `Les ${HEROES.length} sorts`,
    pic: ic('book'),
    sub: 'Prix, recharge et effet réel, chez vous.',
    words: 'liste sorts compétences tableau mana recharge',
    blocks: () => [
      p('Les chiffres tiennent compte du niveau de vos héros. Ceux que vous n’avez pas sont au niveau 1.'),
      table(
        ['Héros', 'Sort', 'Mana', 'Recharge', 'Effet'],
        HEROES.map((d) => {
          const q = heroStats(d.id);
          return [
            `[[hero:${d.id}]]`,
            `[[hero:${d.id}#sort|${d.skill.name}]]`,
            String(d.skill.mana),
            sec(q.cd),
            full(() => spellText(q)),
          ];
        }),
        [0.16, 0.22, 0.09, 0.13, 0.4],
      ),
    ],
  },
  {
    id: 'passifs',
    name: `Les ${HEROES.length} passifs`,
    pic: ic('up_hero'),
    sub: 'Ce qu’un héros apporte rien qu’en étant en poste.',
    words: 'passif bonus permanent liste aura',
    blocks: () => {
      const ids = [...new Set(HEROES.map((d) => d.passiveId))];
      return [
        p(
          'Un passif agit dès que le héros est **en poste**, sans rien faire. Les passifs chiffrés du même genre **s’ajoutent** entre eux.',
        ),
        p(
          'Ceux qui ralentissent, enflamment ou empoisonnent agissent quand leur héros frappe. Entre deux du même genre, seul le plus fort compte.',
        ),
        ...ids.flatMap((k): Block[] => {
          const l = HEROES.filter((d) => d.passiveId === k);
          return [kv(l.map((d): Row => [`[[hero:${d.id}]]`, d.passive])), p(PASSIVE[k])];
        }),
        note(`Une limite : les chances de critique d’un héros s’arrêtent à ${pc(CAPS.crit)}, sans compter le pacte de [[hero:vespera]].`),
      ];
    },
  },
];

// ------------------------------------------------------------------ éléments et raretés
const ELEMENT_ICON: Record<Element, string> = {
  physique: 'arms',
  feu: 'w_arcfeu',
  glace: 'w_givre',
  foudre: 'w_foudre',
  poison: 'cls_assassin',
  sacre: 'r_croix',
  ombre: 'r_anneau4',
  arcane: 'r_orbe',
};
const ELEMENT_TEXT: Record<Element, () => string[]> = {
  physique: () => [
    'L’élément des armes ordinaires : flèches du rempart, baliste, et beaucoup de héros.',
    `C’est le seul que l’[[armure]] affaiblit (−${pc(RULES.armor)}) et que les ennemis [[traits#ghost|spectraux]] esquivent parfois.`,
  ],
  feu: () => [
    'L’élément du canon, des mines et de la [[etats#brulure|brûlure]].',
    'La brûlure empêche les ennemis de se régénérer. Le canon, les mines et certains héros de feu, eux, n’enflamment pas.',
  ],
  glace: () => ['L’élément des héros qui [[etats#ralenti|ralentissent]] ou [[etats#gel|gèlent]]. Tous ne le font pas : leur page le dit.'],
  foudre: () => ['Rare et puissante. Elle touche souvent plusieurs ennemis à la fois.'],
  poison: () => ['L’élément du [[etats#poison|poison]], qui ronge dans la durée.', 'Tous les coups de cet élément n’empoisonnent pas : voyez le passif et le sort du héros.'],
  sacre: () => ['L’élément de la lumière : celui de tous les paladins, et de la moitié des guérisseurs.'],
  ombre: () => ['Efficace contre peu d’ennemis, et plus nombreux sont ceux qui y résistent.'],
  arcane: () => ['L’élément des loups, des esprits, des squelettes et du golem : voir les [[invocations]].', 'Peu d’ennemis y résistent.'],
};
const elementPage = (e: Element): Page => ({
  id: 'elem:' + e,
  name: ELEMENT[e].name,
  pic: ic(ELEMENT_ICON[e]),
  sub: `Faibles : ${FOES.filter((q) => q.weak === e).length}. Résistants : ${FOES.filter((q) => q.resist === e).length}.`,
  words: 'élément type faiblesse résistance',
  group: 'Les huit éléments',
  blocks: () => {
    const weak = FOES.filter((q) => q.weak === e),
      res = FOES.filter((q) => q.resist === e),
      by = HEROES.filter((d) => d.element === e);
    return [
      ul(...ELEMENT_TEXT[e]()),
      h('Ennemis', undefined, 'boss'),
      kv([
        [`Y sont faibles (dégâts ×${full(() => dec(RULES.weak, 1))})`, foes(weak) || 'Aucun', GOOD],
        [`Y résistent (dégâts ×${full(() => dec(RULES.resist, 1))})`, foes(res) || 'Aucun', BAD],
      ]),
      h('Héros', undefined, 'helmet'),
      ...(by.length
        ? [cards(...by.map((d) => ({ to: `hero:${d.id}`, note: CLASS_INFO[d.cls].name })))]
        : [p('Aucun héros n’a cet élément.')]),
    ];
  },
});

export const ELEMENT_PAGES: Page[] = [
  {
    id: 'elements',
    name: 'À quoi servent les éléments',
    pic: ic('r_orbe'),
    sub: 'Huit éléments, des faiblesses et des résistances.',
    words: 'type attaque feu glace foudre poison sacré ombre arcane physique',
    blocks: () => [
      p(
        'Chaque attaque a un élément : celui du héros ou de la machine, physique pour les archers du rempart, arcane pour les loups, les esprits, les squelettes et le golem. Un ennemi peut être faible à l’un et résister à un autre.',
      ),
      table(
        ['Élément', 'Ennemis faibles', 'Ennemis résistants'],
        (Object.keys(ELEMENT) as Element[]).map((e) => [
          `[[elem:${e}]]`,
          foes(FOES.filter((q) => q.weak === e)) || 'Aucun',
          foes(FOES.filter((q) => q.resist === e)) || 'Aucun',
        ]),
        [0.16, 0.46, 0.38],
      ),
      cards('faiblesses', 'degats', 'armure'),
    ],
  },
  ...(Object.keys(ELEMENT) as Element[]).map(elementPage),
  {
    id: 'raretes',
    name: 'Les cinq raretés',
    pic: ic('gems'),
    sub: 'Commun, rare, épique, légendaire, mythique.',
    words: 'couleur commun rare épique légendaire mythique gris bleu violet orange rouge',
    group: 'Raretés',
    blocks: () => [
      p('La rareté se lit à la couleur du cadre. Elle existe pour les héros et pour les équipements.'),
      table(
        ['Rareté', 'Force d’un héros', 'Prix de ses niveaux', 'Bonus d’un objet'],
        (Object.keys(RARITY) as Rarity[]).map((r) => [
          RARITY[r].name,
          `×${full(() => dec(Math.sqrt(RARITY_MULT[r]), 2))}`,
          `×${full(() => dec(RARITY_MULT[r], 1))}`,
          `×${full(() => dec(equipValue(1, r, 1, 'dmg'), 2))}`,
        ]),
        [0.24, 0.25, 0.27, 0.24],
      ),
      ul(
        'La force d’un héros, ce sont ses dégâts et sa vie. Elle multiplie des chiffres de départ propres à chacun : un héros plus rare n’est pas meilleur partout.',
        'La rareté ne change jamais. Pour les **objets**, la [[fusion]] en remplace trois par un nouveau, de la rareté suivante.',
        'Pour un objet, les chances de critique et la recharge grandissent moins vite : voir [[bonus-equip]].',
      ),
      h('Héros par rareté'),
      ...(Object.keys(RARITY) as Rarity[]).map((r) =>
        kv([
          [
            RARITY[r].name,
            link(
              HEROES.filter((d) => d.rarity === r),
              'hero',
            ),
          ],
        ]),
      ),
    ],
  },
];
