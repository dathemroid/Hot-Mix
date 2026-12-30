// HOT MIX: the rules of the game. No drawing and no browser in here, so a script can play a whole level in a second.
// World: 1 unit = about 5 ft. The road runs in x/z, y is up. Everything the player sees is told to the outside through emit(name, data).
(function (root) {
'use strict';
const { sin, cos, atan2, hypot, min, max, PI, abs, floor, sqrt } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { a = (a + PI) % (PI * 2); if (a < 0) a += PI * 2; return a - PI; };

// ---- your fleet ----------------------------------------------------------------------------------------------------
// Four builds of each; the fourth is the big one and does something new (top = what). dmg is per shot (per second for beam and flame), rate = shots a second, r = reach.
const TOWERS = {
  skid: { name: 'Skid Steer', gun: 'Minigun', cost: 65, size: 1.25, sq: 2, tag: 'Fast lead. Good on light trucks.', top: 'Dragon belt: the tracers set trucks on fire',
    lv: [{ dmg: 5.6, rate: 8, r: 6.6 }, { dmg: 8.6, rate: 10, r: 7.2 }, { dmg: 12.5, rate: 13.5, r: 7.8 }, { dmg: 19, rate: 19, r: 8.7, burn: 18 }], up: [60, 150, 540], wear: .5 },
  service: { name: 'Service Truck', gun: 'Rocket pods', cost: 110, size: 1.7, sq: 3, tag: 'Homing rockets. Splash damage.', top: 'Full magazine: nine rockets at a time',
    lv: [{ dmg: 29, rate: .55, r: 8.4, n: 2, splash: 1.6 }, { dmg: 35, rate: .62, r: 9, n: 3, splash: 1.75 }, { dmg: 40, rate: .7, r: 9.8, n: 5, splash: 1.9 }, { dmg: 54, rate: .78, r: 11, n: 9, splash: 2.2 }], up: [100, 210, 760] },
  tack: { name: 'Tack Truck', gun: 'Tar cannon', cost: 80, size: 1.7, sq: 3, tag: 'Tar slows them and every hit on a tarred truck does more.', top: 'Burning tar: it burns and still slows them',
    lv: [{ dmg: 4.5, rate: .5, r: 7, slow: .55, pool: 1.8, soft: 1.22 }, { dmg: 8, rate: .62, r: 7.6, slow: .47, pool: 2.1, soft: 1.3 }, { dmg: 12.5, rate: .75, r: 8.2, slow: .38, pool: 2.5, soft: 1.4 }, { dmg: 20, rate: .9, r: 9, slow: .32, pool: 2.9, soft: 1.5, lit: true }], up: [70, 140, 480] },
  excavator: { name: 'Excavator', gun: 'Cutting laser', cost: 150, size: 1.5, sq: 3, tag: 'Beam gets hotter the longer it holds.', top: 'Split beam: three trucks at once',
    lv: [{ dmg: 50, rate: 0, r: 7.2 }, { dmg: 84, rate: 0, r: 7.8 }, { dmg: 134, rate: 0, r: 8.6 }, { dmg: 200, rate: 0, r: 9.6, beams: 3 }], up: [130, 260, 820] },
  roller: { name: 'Roller', gun: 'Quake drum', cost: 130, size: 1.4, sq: 2, tag: 'Hits everything close. Stuns.', top: 'Earthquake: wider, and it even stops a boss for a moment',
    lv: [{ dmg: 60, rate: .55, r: 4.3, stun: .35 }, { dmg: 98, rate: .6, r: 4.8, stun: .45 }, { dmg: 152, rate: .68, r: 5.3, stun: .6 }, { dmg: 250, rate: .8, r: 6.5, stun: .8, boss: .28 }], up: [115, 230, 760] },
  dump: { name: 'Quad Dump', gun: 'Hot mix mortar', cost: 190, size: 2.1, sq: 4, tag: 'Huge blast, far reach, slow. Sets fires.', top: 'Cluster load: every shell bursts into six more',
    lv: [{ dmg: 170, rate: .28, r: 12, splash: 2.8, min: 3 }, { dmg: 265, rate: .31, r: 13, splash: 3.1, min: 3 }, { dmg: 390, rate: .36, r: 14.5, splash: 3.5, min: 3 }, { dmg: 490, rate: .4, r: 16, splash: 3.8, min: 3, bits: 6 }], up: [170, 330, 980] },
  grader: { name: 'Grader', gun: 'Arc coil', cost: 180, size: 1.8, sq: 3, tag: 'Lightning jumps from truck to truck.', top: 'Thunderhead: twelve jumps, and they stall',
    lv: [{ dmg: 36, rate: .95, r: 6.8, jumps: 3 }, { dmg: 50, rate: 1.05, r: 7.3, jumps: 4 }, { dmg: 68, rate: 1.15, r: 7.9, jumps: 6 }, { dmg: 92, rate: 1.35, r: 8.8, jumps: 12, stun: .22 }], up: [160, 320, 900] },
  telehandler: { name: 'Telehandler', gun: 'Railgun', cost: 240, size: 1.6, sq: 3, tag: 'One shot through the whole line.', top: 'Heavy rail: every hit explodes',
    lv: [{ dmg: 210, rate: .3, r: 13 }, { dmg: 330, rate: .33, r: 14 }, { dmg: 520, rate: .37, r: 15.5 }, { dmg: 800, rate: .44, r: 18, blast: 1.8 }], up: [210, 400, 1200] },
  flamer: { name: 'Paver', gun: 'Flamethrower', model: 'paver', cost: 160, size: 1.55, sq: 3, tag: 'Short reach. Burns everything in front of it.', top: 'Blue flame: longer, wider and twice as hot',
    lv: [{ dmg: 105, rate: 0, r: 5.9, cone: .42 }, { dmg: 170, rate: 0, r: 6.4, cone: .48 }, { dmg: 270, rate: 0, r: 7, cone: .54 }, { dmg: 520, rate: 0, r: 8.1, cone: .64 }], up: [140, 280, 820] },
  saw: { name: 'Milling Machine', gun: 'Saw launcher', model: 'mill', cost: 240, size: 2, sq: 4, tag: 'The blade rides up the road and cuts the whole line.', top: 'Triple saw: three blades in a row',
    lv: [{ dmg: 84, rate: .3, r: 9, n: 1, hits: 7 }, { dmg: 128, rate: .34, r: 9.7, n: 1, hits: 9 }, { dmg: 178, rate: .38, r: 10.5, n: 2, hits: 10 }, { dmg: 270, rate: .42, r: 12, n: 3, hits: 14 }], up: [190, 360, 1050] },
};
// ---- the rust horde --------------------------------------------------------------------------------------------------
// len/wid in world units (the model is scaled to len); arm = taken off every hit; hurt = lives it costs at the gate
// rig = a semi: front axle, kingpin and trailer axles, measured from its middle. cargo = what drives off the trailer when the rig is gone: [machine, how far from the middle]
const FOES = {
  forklift: { name: 'Forklift', hp: 38, v: 2.5, pay: 5, len: 2.3, wid: 1.0, arm: 0, hurt: 1, boom: .6 },
  pickup: { name: 'Pickup', hp: 60, v: 3.1, pay: 6, len: 3.0, wid: 1.2, arm: 0, hurt: 1, boom: .8 },
  ram: { name: 'Runaway Pickup', model: 'pickup', hp: 21, v: 4.9, pay: 5, len: 2.45, wid: .95, arm: 0, hurt: 1, boom: .7, dodge: .55 },      // fast, swerves, ducks bullets and rockets, dies at a touch
  boxvan: { name: 'Box Van', hp: 130, v: 2.0, pay: 9, len: 3.5, wid: 1.4, arm: 1, hurt: 1, boom: 1 },
  flatbed: { name: 'Flatbed', hp: 200, v: 1.9, pay: 12, len: 4.4, wid: 1.4, arm: 2, hurt: 2, boom: 1.1, hit: { kind: 'tire', r: 7.5, every: 6, out: 3.4 } },      // a crew on the bed throws tires at your machines
  trackldr: { name: 'Track Loader', hp: 260, v: 1.8, pay: 14, len: 2.7, wid: 1.6, arm: 5, hurt: 2, boom: 1, floor: 1.5 },
  tanker: { name: 'Fuel Tanker', hp: 240, v: 1.8, pay: 14, len: 4.0, wid: 1.4, arm: 1, hurt: 3, boom: 2.4, blast: 240 },
  rollback: { name: 'Roll Back', hp: 300, v: 1.8, pay: 18, len: 4.7, wid: 1.4, arm: 2, hurt: 2, boom: 1.2, heal: 16 },
  dumpsingle: { name: 'Dump Truck', hp: 480, v: 1.75, pay: 20, len: 4.4, wid: 1.6, arm: 4, hurt: 3, boom: 1.4, floor: 1.6 },
  flowboy: { name: 'Flowboy', hp: 900, v: 1.6, pay: 34, len: 5.8, wid: 1.7, arm: 6, hurt: 5, boom: 1.8, floor: 1.6 },
  excavator: { name: 'Excavator', hp: 700, v: 1.55, pay: 26, len: 3.4, wid: 1.4, arm: 5, hurt: 3, boom: 1.3, hit: { kind: 'bucket', r: 4, every: 4.5, out: 3.6 } },
  paver: { name: 'The Paver', hp: 4200, v: .95, pay: 220, len: 4.6, wid: 3.0, arm: 7, hurt: 12, boom: 3, boss: 1, floor: 1.35, hit: { kind: 'mix', r: 9, every: 6.5, out: 4, n: 2 } },
  lowboy: { name: 'The Lowboy', hp: 6500, v: 1, pay: 260, len: 8.6, wid: 1.9, arm: 6, hurt: 15, boom: 3, boss: 1, rig: [3.92, .83, -3.9], cargo: [['digger', -.77, -.5], ['loader', -3.53, .5]] },
  digger: { name: 'The Digger', model: 'excavator', hp: 1500, v: 1.15, pay: 70, len: 3.3, wid: 1.4, arm: 5, hurt: 6, boom: 2.2, boss: 1, hit: { kind: 'bucket', r: 4.2, every: 3, out: 4.2 } },
  loader: { name: 'The Loader', model: 'trackldr', hp: 1100, v: 1.4, pay: 60, len: 2.5, wid: 1.5, arm: 5, hurt: 5, boom: 2, boss: 1 },
  lowboymill: { name: 'The Mill Rig', hp: 9000, v: 1.05, pay: 200, len: 8.6, wid: 2.0, arm: 7, hurt: 20, boom: 3, boss: 1, rig: [4.01, 1.11, -3.69], cargo: [['mill', -.19, 0]] },
  mill: { name: 'The Road Eater', hp: 11000, v: .9, pay: 500, len: 7.4, wid: 2.2, arm: 9, hurt: 20, boom: 4, boss: 1, floor: 1.4, hit: { kind: 'chips', r: 6.6, every: 7.5, out: 3.2, n: 99 } },
};
// ---- the jobs --------------------------------------------------------------------------------------------------------
// path points [x, z]; a wave = [kind, how many, seconds between, seconds before, road] ...
const LEVELS = [
  { id: 'county', grid: [-.142, .425], name: 'County Road 9', sub: 'Golden hour. One road in.', cash: 240, lives: 20, budget: [1200, 1500, 1900, 2400], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator'],
    roads: [[[-5, -26], [-5, -13], [-1, -9.5], [5.5, -9], [7, -5], [5, -1.4], [-4.5, -1], [-7, 3], [-5, 7], [3, 7.4], [6, 10.4], [5, 14], [0, 15.2], [0, 20]]],
    waves: [
      [['pickup', 6, 1.5, 0]], [['pickup', 6, 1, 0], ['forklift', 5, .7, 4]], [['boxvan', 6, 1.7, 0], ['ram', 4, 1.2, 6]],
      [['forklift', 16, .5, 0], ['boxvan', 4, 1.6, 3]], [['flatbed', 5, 2, 0], ['pickup', 5, .65, 5], ['ram', 6, .8, 8]], [['tanker', 2, 3.2, 1], ['boxvan', 12, 1, 0]],
      [['trackldr', 6, 1.8, 0], ['forklift', 16, .45, 5]], [['flatbed', 8, 1.5, 0], ['tanker', 3, 3, 3], ['ram', 13, .5, 8]],
      [['dumpsingle', 4, 3, 0], ['boxvan', 14, .8, 3]], [['pickup', 9, .8, 0], ['flatbed', 6, 1.7, 3], ['paver', 1, 1, 10], ['ram', 12, .7, 22]] ] },
  { id: 'quarry', grid: [.425, .425], name: 'The Quarry', sub: 'Dust and heavy iron. Tight switchbacks.', cash: 300, lives: 20, budget: [2100, 2600, 3200, 4200], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump'],
    roads: [[[8, -26], [8, -14], [5, -11.6], [-5, -11.6], [-8, -9], [-6, -6], [4.5, -5.4], [7.6, -2], [5, 1.2], [-3, 1.4], [-6.6, 4.6], [-4, 8], [3.4, 8.4], [6.6, 11.6], [4, 15], [0, 16], [0, 20]]],
    waves: [
      [['pickup', 10, .9, 0]], [['boxvan', 8, 1.3, 0], ['forklift', 12, .5, 3]], [['trackldr', 5, 1.8, 0], ['ram', 9, .8, 4]],
      [['tanker', 4, 2.4, 0], ['flatbed', 6, 1.5, 2]], [['dumpsingle', 5, 2.4, 0], ['forklift', 18, .4, 4]], [['rollback', 3, 3, 1], ['boxvan', 14, .8, 0]],
      [['flowboy', 2, 6, 0], ['trackldr', 8, 1.3, 2]], [['pickup', 14, .4, 0], ['ram', 15, .4, 4], ['tanker', 5, 2.2, 3]], [['dumpsingle', 9, 1.7, 0], ['rollback', 4, 3, 3]],
      [['flowboy', 4, 4, 0], ['flatbed', 12, 1, 3]], [['excavator', 7, 2, 0], ['forklift', 14, .35, 5], ['ram', 14, .5, 8], ['tanker', 4, 2.5, 9]], [['boxvan', 16, .8, 0], ['dumpsingle', 5, 2.4, 3], ['lowboy', 1, 1, 13], ['ram', 14, .7, 26]] ] },
  { id: 'plant', grid: [.425, .142], name: 'Plant 3, Midnight', sub: 'Rain, two gates, no backup.', cash: 420, lives: 20, budget: [3400, 4200, 5200, 6700], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    roads: [[[-7, -26], [-7, -13], [-4.6, -9.6], [-7.4, -5.4], [-6.4, -1.4], [-1, .6], [5, 1.6], [7.4, 5], [5, 8.4], [-3, 8.8], [-6, 12], [-3.6, 15.2], [0, 16], [0, 20]],
      [[7, -26], [7, -13], [3.4, -10.6], [1.4, -7.6], [4.4, -4.2], [3.4, -1], [5, 1.6], [7.4, 5], [5, 8.4], [-3, 8.8], [-6, 12], [-3.6, 15.2], [0, 16], [0, 20]]],
    waves: [
      [['pickup', 10, .9, 0, 0], ['pickup', 10, .9, .5, 1]], [['boxvan', 9, 1.2, 0, 0], ['forklift', 16, .5, 2, 1]], [['trackldr', 7, 1.4, 0, 1], ['flatbed', 7, 1.4, 1, 0]],
      [['tanker', 5, 2, 0, 0], ['tanker', 3, 2.4, 3, 1], ['ram', 15, .5, 5, 1]], [['dumpsingle', 6, 2, 0, 0], ['dumpsingle', 5, 2, 2, 1]], [['rollback', 4, 2.4, 0, 1], ['excavator', 6, 2, 1, 0], ['forklift', 24, .35, 6, 0]],
      [['flowboy', 3, 4, 0, 0], ['flowboy', 3, 4, 2, 1]], [['pickup', 18, .35, 0, 0], ['ram', 20, .4, 4, 0], ['boxvan', 24, .5, 2, 1]], [['paver', 1, 1, 0, 1], ['trackldr', 16, 1, 3, 0]],
      [['flowboy', 6, 2.6, 0, 1], ['tanker', 8, 1.6, 2, 0], ['rollback', 5, 2.4, 6, 1]], [['excavator', 14, 1.3, 0, 0], ['dumpsingle', 14, 1.3, 1, 1]], [['pickup', 14, .4, 0, 1], ['lowboy', 1, 1, 2, 0], ['paver', 1, 1, 9, 1], ['ram', 18, .5, 14, 0]],
      [['flowboy', 8, 2, 0, 0], ['flowboy', 8, 2, 1, 1], ['rollback', 6, 3, 4, 0]], [['forklift', 24, .4, 0, 0], ['lowboymill', 1, 1, 9, 0], ['dumpsingle', 12, 2.2, 5, 1], ['ram', 20, .6, 20, 1]] ] },
  { id: 'city', grid: [0, .142], pace: 1.3, name: 'Tight Workzone', sub: 'New buildings going up. No elbow room.', cash: 420, lives: 20, budget: [3400, 4200, 5200, 6700], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    corner: 2.1, crane: { x: -6, z: -1.6, r: 13.4, every: 20, dmg: 260 },
    roads: [[[-8, -26], [-8, -12], [7.6, -12], [7.6, -5], [-2.6, -5], [-2.6, 1.8], [7.6, 1.8], [7.6, 8.6], [-7, 8.6], [-7, 14.8], [0, 14.8], [0, 20]]],
    waves: [
      [['ram', 8, 1.1, 0]], [['boxvan', 10, 1.1, 0], ['forklift', 16, .45, 3]], [['flatbed', 9, 1.2, 0], ['ram', 12, .7, 4]], [['trackldr', 12, 1.1, 0], ['tanker', 5, 2, 2]],
      [['dumpsingle', 9, 1.5, 0], ['pickup', 20, .45, 4]], [['boxvan', 14, .9, 0], ['ram', 18, .6, 8], ['paver', 1, 1, 11]], [['rollback', 6, 2.2, 0], ['excavator', 9, 1.5, 1], ['forklift', 26, .3, 6]],
      [['flowboy', 6, 2.8, 0], ['tanker', 9, 1.5, 3]], [['ram', 44, .28, 0], ['dumpsingle', 8, 1.6, 4]], [['flatbed', 8, 1, 0], ['trackldr', 6, 1.3, 2], ['lowboy', 1, 1, 11], ['flatbed', 5, 1, 17]],
      [['flowboy', 8, 2, 0], ['excavator', 9, 1.6, 2], ['rollback', 4, 2.6, 3]], [['dumpsingle', 20, .9, 0], ['tanker', 8, 1.6, 3], ['ram', 24, .5, 8]], [['pickup', 30, .35, 0], ['paver', 1, 1, 8], ['rollback', 4, 2.4, 9], ['paver', 1, 1, 16]],
      [['flowboy', 7, 2.2, 0], ['lowboymill', 1, 1, 11], ['ram', 30, .6, 14]] ] },
  { id: 'school', grid: [-.283, 0], name: 'School Zone', sub: 'Summer break, nobody home. 20 when flashing.', cash: 460, lives: 20, budget: [4800, 6000, 7500, 9600], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    zone: { on: 8, off: 11, k: .42, at: [[.39, .63], [.34, .6]] },
    roads: [[[-8, -26], [-8, -19], [-8, -14], [-5.2, -11], [0, -10.6], [3, -8], [2.2, -4.6], [-1.8, -3.2], [-6, -2.6], [-8.4, .2], [-7, 4], [-2.6, 5.6], [2, 5.8], [6, 7.2], [7.2, 10.8], [5, 13.8], [1.4, 14.8], [0, 16.6], [0, 20]],
      [[8, -26], [8, -19], [8, -13], [8.6, -7.6], [8.1, -2.4], [8.5, 2.4], [8.4, 6.6], [7.2, 10.8], [5, 13.8], [1.4, 14.8], [0, 16.6], [0, 20]]],
    waves: [
      [['pickup', 9, 1, 0, 0], ['ram', 3, 1.4, 6, 1]], [['boxvan', 8, 1.2, 0, 1], ['ram', 7, .9, 4, 0]], [['trackldr', 6, 1.7, 0, 0], ['flatbed', 6, 1.4, 2, 1]], [['ram', 15, .5, 0, 1], ['tanker', 5, 2, 2, 0]],
      [['dumpsingle', 7, 1.7, 0, 0], ['rollback', 3, 2.6, 1, 1], ['forklift', 20, .4, 5, 0]], [['paver', 1, 1, 0, 0], ['ram', 22, .45, 5, 1], ['excavator', 4, 3.2, 3, 1]], [['flowboy', 5, 3, 0, 1], ['flowboy', 4, 3, 1, 0], ['ram', 14, .7, 8, 0]],
      [['boxvan', 34, .4, 0, 0], ['tanker', 10, 1.4, 2, 1]], [['lowboy', 1, 1, 0, 0], ['dumpsingle', 11, 1.6, 4, 1], ['ram', 20, .6, 8, 0]], [['excavator', 14, 1.3, 0, 1], ['flowboy', 7, 2.4, 2, 0], ['rollback', 6, 2.4, 6, 1]],
      [['ram', 60, .22, 0, 0], ['ram', 36, .4, 2, 1], ['trackldr', 20, .9, 0, 0]], [['dumpsingle', 16, 1.1, 0, 1], ['tanker', 10, 1.6, 0, 0], ['paver', 1, 1, 13, 0], ['paver', 1, 1, 16, 1]],
      [['flowboy', 12, 1.7, 0, 0], ['flowboy', 12, 1.7, 1, 1], ['rollback', 8, 2.4, 4, 1]], [['lowboy', 1, 1, 0, 0], ['lowboymill', 1, 1, 14, 0], ['ram', 46, .5, 6, 1], ['excavator', 12, 2, 12, 1]] ] },
  // way = two roads out of one: the arrow board says which one the next wave takes
  { id: 'detour', grid: [-.142, .425], name: 'Detour', sub: 'Road closed. The arrow board picks the way.', cash: 340, lives: 20, budget: [2400, 3000, 3700, 4800], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader'], way: true,
    roads: [[[0, -26], [0, -21], [0, -16.6], [-3.4, -13], [-7.6, -10.8], [-8.9, -6.4], [-6.4, -2.8], [-5.2, 1], [-8.3, 4.6], [-8.4, 8.8], [-5, 11.4], [-1.5, 12.8], [0, 15], [0, 17], [0, 20]],
      [[0, -26], [0, -21], [0, -16.6], [3.2, -13.4], [7.2, -12], [9, -8.2], [7.8, -3.8], [5, -.6], [5.9, 3.4], [8.9, 6.4], [7.9, 10.4], [4.6, 11.8], [1.5, 12.8], [0, 15], [0, 17], [0, 20]]],
    waves: [
      [['pickup', 8, 1, 0, 0]], [['boxvan', 7, 1.3, 0, 1], ['ram', 5, 1, 4, 1]], [['forklift', 18, .45, 0, 0], ['flatbed', 5, 1.6, 3, 0]], [['trackldr', 7, 1.5, 0, 1], ['ram', 9, .8, 4, 1]],
      [['tanker', 5, 2, 0, 0], ['boxvan', 12, .9, 2, 0]], [['dumpsingle', 6, 1.9, 0, 1], ['rollback', 3, 3, 2, 1], ['pickup', 12, .5, 6, 1]], [['flatbed', 9, 1.3, 0, 0], ['trackldr', 9, 1.3, 2, 1], ['ram', 12, .6, 6, 0]],
      [['paver', 1, 1, 0, 0], ['forklift', 20, .4, 5, 0], ['excavator', 4, 3, 4, 0]], [['flowboy', 5, 2.8, 0, 1], ['tanker', 7, 1.6, 2, 1], ['ram', 16, .5, 7, 1]], [['dumpsingle', 10, 1.6, 0, 0], ['excavator', 8, 1.8, 2, 1]],
      [['boxvan', 28, .5, 0, 1], ['flowboy', 6, 2.4, 3, 0], ['rollback', 5, 2.4, 5, 0]], [['lowboy', 1, 1, 0, 1], ['dumpsingle', 10, 1.7, 5, 0], ['paver', 1, 1, 14, 0], ['ram', 24, .5, 14, 1]] ] },
  // herd = now and then the cows change pastures at one of these places, and everybody stops, the runaway pickups too
  { id: 'farm', grid: [-.283, .142], name: 'Country Side', sub: 'Gravel road. Everybody stops for the cows.', cash: 380, lives: 20, budget: [1900, 2400, 3000, 3900], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader'],
    herd: { at: [[-.4, -11.6], [.6, .3]], first: 10, every: 17, secs: 6 },
    roads: [[[8.8, -26], [8.8, -20], [8.6, -15.6], [6, -12.4], [1.6, -11.6], [-3, -11.6], [-7.2, -10.4], [-9.2, -6.6], [-7.8, -2.4], [-3.6, 0], [.8, .3], [5.2, .6], [8.6, 3], [8.9, 7.2], [6, 10], [1.4, 10.4], [-3.4, 10], [-7.4, 11.2], [-7.6, 14], [-4.4, 15.6], [-1.2, 15.9], [0, 17.5], [0, 20]]],
    waves: [
      [['pickup', 9, .9, 0]], [['boxvan', 8, 1.2, 0], ['ram', 5, 1, 5]], [['flatbed', 7, 1.4, 0], ['forklift', 16, .45, 3]], [['ram', 18, .5, 0], ['trackldr', 7, 1.4, 3]],
      [['tanker', 6, 1.9, 0], ['pickup', 14, .5, 4]], [['dumpsingle', 8, 1.6, 0], ['rollback', 3, 3, 3]], [['paver', 1, 1, 0], ['boxvan', 14, .8, 4], ['ram', 12, .6, 9]], [['flowboy', 6, 2.4, 0], ['forklift', 26, .35, 3]],
      [['excavator', 9, 1.7, 0], ['flatbed', 9, 1.2, 3]], [['ram', 40, .3, 0], ['tanker', 8, 1.5, 4]], [['rollback', 6, 2.2, 0], ['dumpsingle', 14, 1.1, 3]], [['lowboy', 1, 1, 0], ['flowboy', 6, 2.2, 6], ['paver', 1, 1, 16], ['ram', 24, .5, 18]] ] },
  // patrol = now and then a patrol car rolls down the road, and everybody lines up behind it
  { id: 'highway', grid: [.142, .142], pace: 1.6, name: 'Highway', sub: 'Long, straight and fast. The patrol slows them down.', cash: 440, lives: 20, budget: [2200, 2800, 3500, 4500], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    patrol: { v: 1.9, first: 8, every: 30 },
    roads: [[[-8.5, -26], [-8.5, -19], [-8.5, -12], [-8.5, -4], [-8.5, 3], [-8.2, 7], [-6.6, 10.2], [-4.2, 11.3], [-1.8, 10.2], [-.3, 7], [0, 3], [0, -3], [0, -7], [.4, -10.6], [2, -13.6], [4.4, -14.7], [6.8, -13.6], [8.3, -10.6], [8.6, -7], [8.6, 0], [8.6, 6.4], [7.9, 10.6], [5.4, 13.6], [2, 14.9], [0, 16.8], [0, 20]]],
    waves: [
      [['pickup', 8, 1, 0]], [['boxvan', 8, 1.1, 0], ['ram', 6, .9, 5]], [['pickup', 18, .45, 0], ['flatbed', 5, 1.5, 4]], [['tanker', 6, 1.6, 0], ['boxvan', 10, .9, 2]],
      [['dumpsingle', 7, 1.6, 0], ['ram', 16, .6, 5]], [['lowboy', 1, 1, 0], ['pickup', 20, .5, 6], ['flatbed', 6, 1.5, 8]], [['boxvan', 30, .42, 0], ['rollback', 3, 3, 4]],
      [['flowboy', 7, 2, 0], ['tanker', 7, 1.6, 3]], [['ram', 46, .28, 0], ['dumpsingle', 8, 1.6, 5]], [['dumpsingle', 12, 1.2, 0], ['rollback', 5, 2.2, 4], ['lowboy', 1, 1, 9]],
      [['flowboy', 10, 1.5, 0], ['pickup', 26, .4, 4], ['tanker', 6, 1.6, 8]], [['dumpsingle', 18, .9, 0], ['flatbed', 12, 1.2, 3], ['ram', 24, .5, 8]], [['flowboy', 8, 2, 0], ['lowboymill', 1, 1, 8], ['ram', 34, .5, 14], ['lowboy', 1, 1, 20]] ] },
  // rise = the road climbs a bridge and crosses over itself: [where the ramp starts, where it is up, where it goes down, where it is back on the ground], how high
  { id: 'overpass', grid: [0, .425], name: 'Overpass', sub: 'Under the bridge first, then over it.', cash: 440, lives: 20, budget: [3000, 3800, 4700, 6100], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    rise: { at: [[4.6, -15.2], [0, -7.2], [0, -.6], [-6.4, 6.8]], h: 2.7 },
    roads: [[[-8.4, -26], [-8.4, -19], [-8.4, -12], [-7.8, -7.4], [-5, -4.4], [-1.6, -3.8], [2.4, -3.8], [6.2, -4.6], [8.8, -8], [8.2, -12.4], [4.6, -15.2], [1.2, -13.6], [0, -10], [0, -5], [0, -.6], [-.5, 3], [-2.8, 5.8], [-6.4, 6.8], [-9.1, 8.8], [-7.9, 11.6], [-3.8, 12], [.6, 11.4], [4.6, 11.6], [5.8, 13.6], [3.6, 15.4], [.8, 16], [0, 17.6], [0, 20]]],
    waves: [
      [['pickup', 10, .9, 0]], [['boxvan', 9, 1.2, 0], ['ram', 6, .9, 5]], [['flatbed', 8, 1.4, 0], ['forklift', 18, .4, 4]], [['tanker', 6, 1.8, 0], ['ram', 14, .6, 4]],
      [['trackldr', 12, 1.1, 0], ['pickup', 14, .5, 5]], [['dumpsingle', 9, 1.5, 0], ['rollback', 3, 3, 3]], [['paver', 1, 1, 0], ['boxvan', 18, .7, 4], ['ram', 14, .5, 10]], [['flowboy', 7, 2.2, 0], ['excavator', 5, 2.4, 3]],
      [['forklift', 40, .25, 0], ['tanker', 8, 1.5, 4]], [['lowboy', 1, 1, 0], ['dumpsingle', 10, 1.5, 6], ['ram', 20, .5, 10]], [['excavator', 12, 1.4, 0], ['flowboy', 7, 2.2, 2]],
      [['rollback', 8, 2, 0], ['dumpsingle', 16, 1, 3], ['ram', 26, .4, 8]], [['flowboy', 8, 2, 0], ['lowboymill', 1, 1, 8], ['paver', 1, 1, 20], ['ram', 30, .5, 16]] ] },
  // bumps = points on the road where every truck has to brake, all but the runaway pickups
  { id: 'lot', grid: [.142, -.142], pace: 1.35, name: 'Parking Lot', sub: 'Everybody brakes for the speed bumps.', cash: 440, lives: 20, budget: [3100, 3900, 4900, 6300], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    bumps: [[-2.4, -13.8], [5.6, -7.8], [-2.2, -1], [-9, 6.6], [-1, 11.6]],
    roads: [[[-9.2, -26], [-9.2, -20], [-9.2, -16.4], [-7.6, -14.2], [-4.6, -13.8], [0, -13.8], [4.4, -13.8], [8, -13.2], [9.2, -10.6], [7.6, -8.8], [3.6, -6], [-1, -2.1], [-5.6, 1.4], [-8.6, 4.2], [-9.2, 7.6], [-7.6, 10.4], [-4.4, 11.5], [0, 11.6], [3.8, 11.4], [5.6, 13], [4, 15], [1, 15.7], [0, 17.4], [0, 20]]],
    waves: [
      [['pickup', 9, .9, 0]], [['ram', 8, .9, 0], ['boxvan', 7, 1.2, 3]], [['forklift', 22, .4, 0], ['flatbed', 6, 1.5, 3]], [['boxvan', 16, .7, 0], ['tanker', 4, 2.2, 4]],
      [['pickup', 26, .35, 0], ['dumpsingle', 6, 1.7, 4]], [['paver', 1, 1, 0], ['forklift', 26, .35, 4], ['ram', 12, .6, 10]], [['flowboy', 7, 2.2, 0], ['forklift', 30, .3, 4]],
      [['ram', 46, .28, 0], ['tanker', 9, 1.4, 4]], [['lowboy', 1, 1, 0], ['excavator', 8, 1.8, 5], ['boxvan', 20, .6, 8]], [['dumpsingle', 18, .95, 0], ['flatbed', 10, 1.3, 4]],
      [['flowboy', 10, 1.7, 0], ['rollback', 6, 2.2, 3], ['pickup', 30, .35, 8]], [['paver', 1, 1, 0], ['excavator', 10, 1.6, 4], ['paver', 1, 1, 10], ['ram', 34, .5, 16], ['lowboymill', 1, 1, 21]] ] },
  // snow = a squall comes and goes: the trucks slow down to k, and no machine reaches farther than r of its reach
  { id: 'hood', grid: [.142, .283], name: 'Neighborhood', sub: 'First snow. In a squall nobody sees far.', cash: 480, lives: 20, budget: [3100, 3900, 4900, 6300], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    snow: { first: 9, on: 10, off: 15, k: .66, r: .82 },
    roads: [[[-4.4, -26], [-4.4, -20], [-4.6, -14.6], [-7.8, -11], [-8.6, -6.4], [-6, -2.8], [-1.6, -2.2], [2.4, -.6], [6.4, 1], [8.8, 4.2], [7.2, 8], [3, 9.2], [-2, 8.8], [-6.6, 9.6], [-8, 12.6], [-5, 15.3], [-1.2, 15.7], [0, 17.4], [0, 20]],
      [[18, -9.4], [14, -9.4], [10, -9.8], [6, -10.4], [3.4, -8], [4.2, -4.4], [6.6, -1.6], [8, 1], [8.8, 4.2], [7.2, 8], [3, 9.2], [-2, 8.8], [-6.6, 9.6], [-8, 12.6], [-5, 15.3], [-1.2, 15.7], [0, 17.4], [0, 20]]],
    waves: [
      [['pickup', 8, 1, 0, 0], ['ram', 3, 1.4, 6, 1]], [['boxvan', 8, 1.2, 0, 0], ['pickup', 6, .9, 3, 1]], [['flatbed', 6, 1.5, 0, 1], ['forklift', 14, .5, 3, 0]], [['tanker', 6, 1.8, 0, 0], ['ram', 14, .6, 4, 1]],
      [['dumpsingle', 8, 1.6, 0, 0], ['boxvan', 12, .8, 3, 1]], [['paver', 1, 1, 0, 0], ['ram', 20, .5, 5, 1], ['trackldr', 6, 1.6, 4, 1]], [['flowboy', 5, 2.8, 0, 0], ['flowboy', 4, 3, 2, 1], ['rollback', 3, 3, 4, 0]],
      [['boxvan', 34, .4, 0, 0], ['tanker', 8, 1.5, 3, 1]], [['lowboy', 1, 1, 0, 1], ['dumpsingle', 12, 1.5, 4, 0], ['ram', 18, .6, 8, 0]], [['excavator', 12, 1.5, 0, 0], ['flatbed', 12, 1.2, 2, 1]],
      [['ram', 44, .28, 0, 1], ['pickup', 36, .34, 2, 0], ['trackldr', 14, 1.1, 0, 0]], [['flowboy', 9, 1.9, 0, 1], ['rollback', 7, 2.2, 3, 0], ['dumpsingle', 10, 1.4, 4, 0]],
      [['paver', 1, 1, 0, 0], ['paver', 1, 1, 6, 1], ['tanker', 12, 1.4, 4, 0]], [['lowboymill', 1, 1, 0, 0], ['lowboy', 1, 1, 10, 1], ['excavator', 12, 1.8, 8, 0], ['ram', 40, .5, 12, 1]] ] },
  // most = the homeowners' board allows no more machines than that
  { id: 'condos', grid: [-.283, .425], pace: 1.2, name: 'The Condos', sub: 'Pool side. The HOA allows 8 machines, not one more.', cash: 620, lives: 20, budget: [3000, 3800, 4700, 6100], half: [12, 18], kit: ['skid', 'service', 'tack', 'excavator', 'roller', 'dump', 'grader', 'telehandler'],
    most: 8,
    roads: [[[8.4, -26], [8.4, -20], [8, -15.6], [4.6, -13.4], [-.6, -13.2], [-5.4, -13], [-8.8, -10.4], [-8, -6.8], [-4, -5.8], [1, -6], [5.6, -5.6], [8.8, -2.6], [8.9, 2], [7.4, 6], [3.4, 7.6], [-1.6, 7.4], [-6.4, 7], [-9, 9.4], [-7.8, 13], [-4, 14.8], [-1, 15.6], [0, 17.4], [0, 20]]],
    waves: [
      [['pickup', 10, .8, 0]], [['boxvan', 9, 1.1, 0], ['ram', 8, .7, 5]], [['flatbed', 8, 1.3, 0], ['forklift', 18, .4, 4]], [['trackldr', 10, 1.2, 0], ['tanker', 4, 2.2, 3]],
      [['dumpsingle', 8, 1.5, 0], ['pickup', 18, .45, 4]], [['paver', 1, 1, 0], ['boxvan', 16, .8, 4], ['ram', 14, .6, 10]], [['rollback', 5, 2.4, 0], ['excavator', 7, 1.8, 2]], [['flowboy', 8, 2, 0], ['tanker', 8, 1.5, 3]],
      [['forklift', 46, .25, 0], ['ram', 30, .35, 5]], [['lowboy', 1, 1, 0], ['dumpsingle', 12, 1.4, 6], ['flatbed', 10, 1.2, 8]], [['excavator', 14, 1.3, 0], ['rollback', 6, 2.2, 4]],
      [['flowboy', 14, 1.4, 0], ['pickup', 30, .4, 5]], [['paver', 1, 1, 0], ['dumpsingle', 14, 1.3, 4], ['lowboy', 1, 1, 9]], [['lowboymill', 1, 1, 0], ['flowboy', 10, 2, 6], ['ram', 38, .5, 14], ['paver', 1, 1, 18]] ] },
];
const MARK = [1.5, 0];                               // a called-out truck: everyone aims for the weak spot. Hits count this much more, its armor this much
const HARD = [2.7, 2.65, 1.4, 2.2, 1.25, 1, 1.9, 1.35, 2.3, 2.05, 1.45, 2.1];             // a level's own multiplier on truck health
const STEPS = [0, .3, .75, 1.3, 2], P = [];      // how far a driver looks
const ROAD = 1.75;                   // half the road's width: no machine parks on it
const SQ = .85, CLEAR = .3;          // the parking squares: how wide one is, and how far its middle keeps off the road and off anything that stands around

function buildRoad(pts) {            // rounded corners, then even steps along the line
  const c = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[min(i + 2, pts.length - 1)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t, f = (a, b, d, e) => .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (3 * b - a - 3 * d + e) * t3);
      c.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  c.push(pts[pts.length - 1]);
  const step = .25, out = [c[0]]; let left = step;
  for (let i = 1; i < c.length; i++) {
    let [ax, az] = c[i - 1]; const [bx, bz] = c[i]; let d = hypot(bx - ax, bz - az);
    while (d >= left) { const t = left / d; ax += (bx - ax) * t; az += (bz - az) * t; out.push([ax, az]); d -= left; left = step; }
    left -= d;
  }
  return { pts: out, step, len: (out.length - 1) * step };
}
function at(road, s, o) {            // the point s along the road (straight on past both ends)
  const p = road.pts, f = clamp(s / road.step, 0, p.length - 1.001), i = floor(f), t = f - i, a = p[i], b = p[i + 1];
  o.x = lerp(a[0], b[0], t); o.z = lerp(a[1], b[1], t);
  const dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz) || 1; o.dx = dx / l; o.dz = dz / l;
  const over = s < 0 ? s : s > road.len ? s - road.len : 0; o.x += o.dx * over; o.z += o.dz * over; return o;
}

const hAt = (r, s) => { if (!r.h) return 0; const f = clamp(s / r.step, 0, r.h.length - 1.001), i = floor(f); return lerp(r.h[i], r.h[i + 1], f - i); };      // how high the road is there: 0 everywhere but on a bridge
const ease = (t) => { t = clamp(t, 0, 1); const q = .22, v = 1 / (1 - q); return t < q ? v * t * t / (2 * q) : t > 1 - q ? 1 - v * (1 - t) * (1 - t) / (2 * q) : v * (t - q / 2); };      // a straight ramp with a soft start and a soft end
const spotOn = (r, [x, z], from) => { let b = [99, 0]; for (let i = Math.round((from || 0) / r.step); i < r.pts.length; i++) { const d = hypot(r.pts[i][0] - x, r.pts[i][1] - z); if (d < b[0]) b = [d, i * r.step]; } return b[1]; };      // how far down the road a point of the plan is
const street = (pts, R) => {           // corner points -> even points along straight blocks with round corners
  const o = []; pts.forEach((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) { o.push(p); return; } const la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]), r = min(R, la * .48, lb * .48), p0 = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], p1 = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r]; for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]); } });
  const d = [o[0]]; for (let i = 1; i < o.length; i++) { const a = d[d.length - 1], b = o[i], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(l / .5)); if (l < .1 && i < o.length - 1) continue; for (let k = 1; k <= n; k++) d.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } return d;
};
for (const L of LEVELS) if (L.corner) L.roads = L.roads.map((r) => street(r, L.corner));

// what a win is worth. Every retry of a lost wave costs one star, but a win is always worth one
const SUPER = { 5: 1.3, 7: 1.8, 8: 1.65 };              // and once more on top for a Superintendent: the jobs a full garage found too easy
const OVER = [1.15, 1.004];                            // overtime: every wave this much tougher than the one before, and that much more every time
const stars = (lives, full, again) => max(1, (lives >= full * .9 ? 3 : lives >= full * .5 ? 2 : 1) - (again || 0));

class Game {
  constructor(levelIndex, emit, seed, tough, perk) {                  // perk = what the garage adds
    const k = this.k = Object.assign({ cash: 0, lives: 0, dmg: 1, reach: 1, fix: 1, fuel: 1, sell: .7, load: 0, pass: 0, kit: [] }, perk); this.T = {}; for (const n in TOWERS) this.T[n] = Object.assign({}, TOWERS[n], { lv: TOWERS[n].lv.map((l) => Object.assign({}, l, { dmg: l.dmg * k.dmg, r: l.r * k.reach })) });
    this.li = levelIndex; this.L = LEVELS[levelIndex] || levelIndex;      // a level of its own is fine too, see strength()
    this.emit = emit || (() => {}); this.seed = seed || 7; this.tough = tough || 1; this.hard = this.tough < 1 ? 0 : this.tough > 1.5 ? 3 : this.tough > 1 ? 2 : 1; this.budget = (this.L.budget || [])[this.hard] || 0; this.used = 0; this.most = 0; this.gone = [0, 0];
    this.roads = this.L.roads.map(buildRoad); for (const r of this.roads) { const p = r.pts, m = 4; if (this.L.rise) { const q = this.L.rise, a = []; for (const o of q.at) a.push(spotOn(r, o, a.length ? a[a.length - 1] + 4 : 0)); r.up = a; r.top = q.h; r.h = Float32Array.from(p, (_, i) => q.h * ease((i * r.step - a[0]) / (a[1] - a[0])) * (1 - ease((i * r.step - a[2]) / (a[3] - a[2])))); } if (this.L.bumps) { r.bumps = []; for (const o of this.L.bumps) r.bumps.push(spotOn(r, o, r.bumps.length ? r.bumps[r.bumps.length - 1] + 3 : 0)); } if (this.L.herd) { r.herd = []; for (const o of this.L.herd.at) r.herd.push(spotOn(r, o)); } r.k = new Float32Array(p.length); for (let i = m; i < p.length - m; i++) { const ax = p[i][0] - p[i - m][0], az = p[i][1] - p[i - m][1], bx = p[i + m][0] - p[i][0], bz = p[i + m][1] - p[i][1]; r.k[i] = atan2(ax * bz - az * bx, ax * bx + az * bz) / (m * r.step); } } this.kit = this.L.kit.concat(k.kit); this.cash = this.L.cash + k.cash; this.lives = this.full = this.L.lives + k.lives; this.extra = false; this.mark = null; this.throwT = 0; this.wave = 0; this.t = 0; this.power = 0;
    this.foes = []; this.towers = []; this.shots = []; this.pools = []; this.queue = []; this.calls = []; this.state = 'build'; this.next = 0; this.kills = 0; this.id = 1; this.combo = 0; this.comboT = 0; this.crusher = null; this.hits = 0; this.calm = true; this.row = 0; this.again = 0; this.wait = false; this.zoneOn = false; this.zoneT = 3; this.craneT = 12; this.snowOn = false; this.cop = null; if (this.L.snow) { this.snowT = this.L.snow.first; this.Tn = {}; for (const q in this.T) this.Tn[q] = this.T[q].lv.map((l) => Object.assign({}, l, { r: l.r * this.L.snow.r })); } if (this.L.patrol) this.copT = this.L.patrol.first; this.herd = null; this.herdN = 0; if (this.L.herd) this.herdT = this.L.herd.first; this.side = { drop: { dealt: 0, kills: 0 }, roll: { dealt: 0, kills: 0 }, crane: { dealt: 0, kills: 0 }, blast: { dealt: 0, kills: 0 } };      // side = what was wrecked by anything but a machine
    const [a, b] = this.roads; let n = 0; if (b) while (n < min(a.pts.length, b.pts.length) && hypot(a.pts[a.pts.length - 1 - n][0] - b.pts[b.pts.length - 1 - n][0], a.pts[a.pts.length - 1 - n][1] - b.pts[b.pts.length - 1 - n][1]) < .2) n++; this.merge = b ? n * a.step + 4.5 : 0;      // from here to the gate two roads are one (and a little before it: they take turns)
    n = 0; if (b) while (n < min(a.pts.length, b.pts.length) && hypot(a.pts[n][0] - b.pts[n][0], a.pts[n][1] - b.pts[n][1]) < .2) n++; this.fork = n > 8 ? n * a.step + 4.5 : 0; this.long = b ? max(a.len, b.len) : 0;      // or they start as one and part ways
  }
  rnd() { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  // ---- building
  roadGap(x, z) { let d = 99; for (const r of this.roads) for (let i = 0; i < r.pts.length; i += 2) d = min(d, hypot(r.pts[i][0] - x, r.pts[i][1] - z)); return d; }
  // parking goes by squares: a machine takes sq x sq of them, and the squares on the screen are the very ones the rules look at
  lot() {                                                              // which squares are open ground. The road and the scenery do not move, so once is enough
    if (this.sqs && this.sqs.of === this.blocks) return this.sqs; const [hx, hz] = this.L.half, [ox, oz] = this.L.grid || [0, 0], W = 30, H = 44, x0 = ox - W * SQ / 2, z0 = oz - H * SQ / 2, o = new Uint8Array(W * H), B = this.blocks || [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + .5) * SQ, z = z0 + (j + .5) * SQ; if (abs(x) < hx + .5 && abs(z) < hz + .5 && hypot(x, z - hz) > 3 && this.roadGap(x, z) > ROAD + CLEAR && !B.some((b) => hypot(b.x - x, b.z - z) < b.r + CLEAR)) o[j * W + i] = 1; }
    return this.sqs = { of: this.blocks, W, H, x0, z0, o };
  }
  fits(n, i, j) {                                                      // n x n squares with this one in the corner: all open, and nobody parked there
    const G = this.lot(), [hx, hz] = this.L.half, x = G.x0 + (i + n / 2) * SQ, z = G.z0 + (j + n / 2) * SQ; if (abs(x) > hx - .9 || abs(z) > hz - 1.2) return false;
    for (let b = j; b < j + n; b++) for (let a = i; a < i + n; a++) if (!G.o[b * G.W + a]) return false;
    return !this.towers.some((t) => max(abs(t.x - x), abs(t.z - z)) < (TOWERS[t.kind].sq + n) * SQ / 2 - .01);
  }
  spot(kind, x, z) {                                                   // the squares it takes when its middle is held over this point
    const G = this.lot(), n = TOWERS[kind].sq, i = Math.round((x - G.x0) / SQ - n / 2), j = Math.round((z - G.z0) / SQ - n / 2); return { x: G.x0 + (i + n / 2) * SQ, z: G.z0 + (j + n / 2) * SQ, i, j, n, ok: this.fits(n, i, j) };
  }
  canPlace(kind, x, z) { return this.spot(kind, x, z).ok; }
  room(kind) {                                                         // every square for this machine: 0 road or scenery, 1 open but too tight for it, 2 it can stand here, 3 taken
    const G = this.lot(), n = TOWERS[kind].sq, s = G.o.slice(); for (let j = 0; j <= G.H - n; j++) for (let i = 0; i <= G.W - n; i++) if (this.fits(n, i, j)) for (let b = j; b < j + n; b++) s.fill(2, b * G.W + i, b * G.W + i + n);
    for (const t of this.towers) { const h = (TOWERS[t.kind].sq + 1) * SQ / 2 - .01; for (let j = 0; j < G.H; j++) for (let i = 0; i < G.W; i++) if (abs(G.x0 + (i + .5) * SQ - t.x) < h && abs(G.z0 + (j + .5) * SQ - t.z) < h) s[j * G.W + i] = 3; } return s;
  }
  nearest(kind, x, z, far) {                                           // the closest place where it fits. One that covers the square under the point comes first: a green square never says no
    const s = this.spot(kind, x, z); if (s.ok) return s; const G = this.lot(), r = Math.ceil(far / SQ), n = s.n; let b = null, bd = 99;
    for (let j = s.j - r; j <= s.j + r; j++) for (let i = s.i - r; i <= s.i + r; i++) { const X = G.x0 + (i + n / 2) * SQ, Z = G.z0 + (j + n / 2) * SQ, d = hypot(X - x, Z - z), c = max(abs(X - x), abs(Z - z)) < n * SQ / 2 ? d : d + 9; if (d <= far && c < bd && this.fits(n, i, j)) { bd = c; b = { x: X, z: Z, i, j, n, ok: true }; } }
    return b;
  }
  place(kind, x, z) {
    const D = TOWERS[kind], s = this.spot(kind, x, z); if (this.cash < D.cost || !s.ok || this.packed()) return null; this.cash -= D.cost; this.used += D.cost; const t = this.put(kind, s.x, s.z); this.touch(); return t;
  }
  put(kind, x, z) {                                                    // parks it right here, facing the road. No questions asked: a saved job may have machines from before there were squares
    let near = [99, 0]; for (const r of this.roads) for (const p of r.pts) { const d = hypot(p[0] - x, p[1] - z); if (d < near[0]) near = [d, atan2(p[0] - x, p[1] - z)]; }
    const t = { id: this.id++, kind, x, z, lv: 0, body: near[1], yaw: near[1], pitch: 0, cd: .4, spent: TOWERS[kind].cost, heat: 0, spin: 0, kick: 0, foe: null, aim: 'first', born: this.t, hinge: 0, kills: 0, dealt: 0, shift: 0, busy: 0, shot: 0, hit: 0 };
    this.towers.push(t); this.most = max(this.most, this.towers.length); this.emit('placed', t); return t;
  }
  packed() { return !!this.L.most && this.towers.length >= this.L.most; }      // no room for one more, by the rules of the place
  reach(kind, lv) { return this.snowOn ? this.Tn[kind][lv].r : this.T[kind].lv[lv].r; }
  upCost(t) { return TOWERS[t.kind].up[t.lv] || 0; }
  upgrade(t) { const c = this.upCost(t); if (!c || this.cash < c) return false; this.cash -= c; this.used += c; t.spent += c; t.lv++; this.emit('upgraded', t); this.touch(); return true; }
  // hands off: a wave you get through without a new machine or an upgrade pays extra, and more with every one in a row
  calmPay() { return floor((CALM[0] + max(1, this.wave) * CALM[1]) * (1 + CALM[2] * min(CALM[3], this.row))); }
  touch() { if (this.state !== 'wave' || !this.calm) return; const lost = this.calmPay(); this.calm = false; this.row = 0; this.emit('touched', lost); }
  // the machine budget of a job: every dollar for machines and upgrades counts, and selling does not bring it back. Win under it: 1 cone, and 1 more for every tenth you stay below
  thrift() { return this.budget ? 1 - this.used / this.budget : -1; }
  credit() { const k = this.thrift(); return k < 0 ? 0 : min(CREDIT[this.hard], 1 + floor(k * 10 + 1e-6)); }
  // how well does it stand there? [share of the wave time it had a truck in reach, share of its fire that did any work]. A tack truck: how much of its tack a truck drove through
  effort(t) { return [t.shift > 5 ? t.busy / t.shift : null, t.shot > 0 ? min(1, t.hit / t.shot) : null]; }
  sellFor(t) { return floor(t.spent * this.k.sell); }
  // how well the crew is used, 0 to 1: the time its machines had a truck in reach, times the part of their fire that did anything. A dear machine weighs more, a sold one still counts
  worth(t) { return t.spent * t.busy * (t.shot > 0 ? min(1, t.hit / t.shot) : 1); }
  work() { let [a, b] = this.gone; for (const t of this.towers) { a += t.spent * t.shift; b += this.worth(t); } return a > 0 ? b / a : 0; }
  care() { const w = this.work() + 1e-6; return WORK.filter((v) => w >= v).length; }
  sell(t) { const i = this.towers.indexOf(t); if (i < 0) return; this.gone[0] += t.spent * t.shift; this.gone[1] += this.worth(t); this.towers.splice(i, 1); this.cash += this.sellFor(t); this.emit('sold', t); }
  target(e) { this.mark = e && !e.dead && this.mark !== e ? e : null; for (const t of this.towers) t.look = 0; this.emit('marked', this.mark); }      // everyone in reach goes after this one
  jam(t, secs) { if (t.jam > 0 || t.safe > 0 || !this.towers.includes(t)) return; t.jam = t.jamOf = secs * (this.tough < 1 ? .6 : this.tough > 1 ? 1.35 : 1) * this.k.fix; t.foe = t.beam = null; t.flame = t.on = false; this.emit('jam', t); }
  fix(t) { if (!(t.jam > 0)) return false; t.jam = 0; t.safe = 3; this.emit('fixed', { t, tap: true }); return true; }
  // ---- waves
  keepGoing() { if (this.state !== 'won') return; this.extra = true; this.state = 'build'; this.next = 25; }
  more(n) {                                                            // overtime: wave n after the last one, made up on the spot
    const two = this.roads.length > 1, rd = () => two && this.rnd() < .5 ? 1 : 0, pull = (l) => l.splice(floor(this.rnd() * l.length), 1)[0], w = [];
    const heavy = [['boxvan', 12, .8], ['flatbed', 9, 1.1], ['trackldr', 9, 1.2], ['tanker', 6, 1.6], ['dumpsingle', 8, 1.4], ['rollback', 4, 2.4], ['flowboy', 5, 2.4], ['excavator', 6, 1.8]], light = [['pickup', 14, .5], ['ram', 16, .5], ['forklift', 16, .45]];
    [pull(heavy), pull(heavy), pull(light)].forEach((g, i) => w.push([g[0], min(38, Math.round(g[1] * (1 + n * .12))), g[2] / (1 + n * .03), i * 3, rd()]));
    if (n % 3 === 0) for (let i = 0; i <= min(2, floor(n / 9)); i++) w.push([['paver', 'lowboy', 'lowboymill'][(n / 3 - 1 + i) % 3], 1, 1, 6 + i * 12, rd()]); return w;
  }
  ways() {                                                             // which way the wave takes that is on the road, or else the next one: 0, 1, or 2 = both
    const w = this.L.waves[this.state === 'wave' ? this.wave - 1 : this.wave]; if (!w || this.extra) return 2; const b = w.some((g) => g[4]); return b && w.some((g) => !g[4]) ? 2 : b ? 1 : 0;
  }
  // again = how many lost waves were tried once more. wait = the break before such a wave lasts until the player sends it
  startWave() {
    const last = this.L.waves.length; if ((this.wave >= last && !this.extra) || this.state === 'won' || this.state === 'lost') return false;
    if (this.state === 'build' && this.next > 0 && this.wave) { const b = floor(this.next * 1.5); this.cash += b; this.emit('early', b); }
    const w = this.L.waves[this.wave] || this.more(this.wave - last + 1); this.wave++; let boss = null;
    for (const [kind, n, gap, wait, road] of w) for (let i = 0; i < n; i++) this.queue.push({ kind, at: this.t + wait + i * gap, road: road || 0 });
    for (const g of w) if (FOES[g[0]].boss) boss = g[0];
    this.queue.sort((a, b) => a.at - b.at); this.state = 'wave'; this.calm = true; this.wait = false; this.emit('wave', { n: this.wave, of: last, boss, extra: this.wave > last ? this.wave - last : 0 }); return true;
  }
  enter(kind, road) {                                                  // two files; the next truck lines up behind the shorter one, never inside another
    const D = FOES[kind], u = D.boss ? 0 : D.dodge ? .62 : max(.7, D.wid / 2 + .03); let best = null;
    for (const sd of D.boss ? [1] : this.rnd() < .5 ? [1, -1] : [-1, 1]) { let s = -D.len * .6; for (const o of this.foes) if (!o.dead && (o.road === road || (this.fork && o.s < this.fork)) && abs(o.lane - sd * u) < (o.D.wid + D.wid) / 2) s = min(s, o.s - (o.D.len + D.len) / 2 - .25); if (this.cop && this.cop.road === road) s = min(s, this.cop.s - 1.8 - D.len / 2); if (!best || s > best.s + .01) best = { s, lane: sd * u }; } return best;
  }
  spawn(kind, road, s, extra) {
    const D = FOES[kind], w = this.wave - 1, over = max(0, this.wave - this.L.waves.length), grow = (D.boss ? 1 : 1 + w * .08 + (w > 6 ? (w - 6) * .1 : 0)) * Math.pow(OVER[0], over) * Math.pow(OVER[1], over * over), hp = D.hp * grow * HARD[this.li] * this.tough * (this.hard > 2 && SUPER[this.li] || 1), g = s === undefined ? this.enter(kind, road) : { s, lane: 0 };
    const e = Object.assign({ id: this.id++, kind, D, hp, max: hp, s: g.s, road, lane: g.lane, slope: 0, amp: 0, slow: 1, slowT: 0, burn: 0, burnT: 0, stun: 0, x: 0, z: 0, dx: 0, dz: 1, yaw: 0, y: 0, tilt: 0, hy: 0, roll: 0, rollV: 0, pit: 0, pitV: 0, flash: 0, dist: 0, tar: 0, soft: 1, v: 0, dead: false, heat: 0, safe: 0, rush: 0, bend: 0, mad: false, cap: 99 }, extra);
    e.want = e.lane; this.pose(e); e.yaw = atan2(e.dx, e.dz); this.foes.push(e); this.emit('spawn', e); return e;
  }
  pose(e) {                                                            // both axles follow the road; a semi hangs its trailer on the kingpin
    const g = e.D.rig, h = g ? g[0] : e.D.len * .36, k = g ? g[1] : -h, r = this.roads[e.road], a = at(r, e.s + h, A), u = this.laneAt(e, e.s + h), ax = a.x - a.dz * u, az = a.z + a.dx * u, b = at(r, e.s + k, B), w = this.laneAt(e, e.s + k), bx = b.x - b.dz * w, bz = b.z + b.dx * w;
    const l = hypot(ax - bx, az - bz) || 1; e.dx = (ax - bx) / l; e.dz = (az - bz) / l; e.nx = ax; e.nz = az; const y = atan2(e.dx, e.dz), turn = wrap(y - e.yaw); e.yaw = y; e.turn = turn;
    if (g) { const c = at(r, e.s + g[2], C), m = hypot(bx - c.x, bz - c.z) || 1, tx = (bx - c.x) / m, tz = (bz - c.z) / m; e.hx = bx; e.hz = bz; e.rx = c.x; e.rz = c.z; e.bend = wrap(atan2(tx, tz) - y); e.x = bx - tx * k; e.z = bz - tz * k; } else { e.x = (ax + bx) / 2; e.z = (az + bz) / 2; }
    if (r.h) { const q = g ? g[2] : k, l = h - q, y0 = hAt(r, e.s + q), t = (hAt(r, e.s + h) - y0) / l; let up = 0; for (let i = 1; i < 8; i++) { const f = l * i / 8; up = max(up, hAt(r, e.s + q + f) - y0 - t * f); } up *= .8; e.tilt = Math.atan(t); e.y = y0 - t * q + up; if (g) e.hy = y0 + t * (k - q) + up; }      // on a bridge: as high as its axles, and over the hump
  }
  laneAt(e, s) { return e.lane + e.slope * (s - e.s) + (e.amp ? sin(s * .66 + e.road * 2) * e.amp : 0); }      // the front axle leads a lane change; the pickups weave as a pack
  hurt(e, dmg, by, pierce) {
    if (e.dead || e.safe > 0) return; const fired = dmg; let part = 0; if (e.tar > 0 && e.soft > 1) { const x = dmg * (e.soft - 1); dmg += x; if (e.softBy && dmg > 0) part = x / dmg; } const m = e === this.mark; if (m) dmg *= MARK[0]; dmg = max(dmg * .25, dmg - (pierce ? 0 : e.D.arm * (m ? MARK[1] : 1))); e.hp -= dmg; e.flash = min(1, e.flash + (dmg > 3 ? .25 : 0) + dmg / e.max); const took = min(dmg, e.hp + dmg); if (part) e.softBy.dealt += took * part; if (by) { by.dealt += took * (1 - part); if (by.kind && by.kind !== 'tack') { by.shot += fired; by.hit += min(fired, took); } }
    if (e.hp <= 0) this.kill(e, by);
  }
  kill(e, by, flat) {
    if (e.dead) return; e.dead = true; this.kills++; if (by) by.kills++; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.1;
    const pay = e.D.pay + (this.combo > 3 ? 1 : 0); this.cash += pay; const was = this.power; this.power = min(100, this.power + (e.D.boss ? 30 : 1 + e.D.pay * .11) * this.k.fuel); if (was < 100 && this.power >= 100) this.emit('powerFull');
    this.emit('dead', { e, pay, by, flat, combo: this.combo });
    if (e.D.blast) this.calls.push({ t: this.t + .07, f: () => { this.splash(e.x, e.z, 3.4, e.D.blast, this.side.blast, true); this.lightTar(e.x, e.z, 3.6); } });
    const marked = this.mark === e; if (marked) this.mark = null;
    if (e.D.cargo) this.emit('last', { e, got: e.D.cargo.map(([k, ds, lane], i) => this.spawn(k, e.road, e.s + ds, { lane, stun: 1.5 + i * .4, safe: 1.5, rush: 2.4, from: e })) });      // the load outlives the rig: one last charge
    if (marked) { const o = this.foes.find((k) => !k.dead && k.from && (k.from === e || k.from === e.from)); if (o) this.mark = o; this.emit('marked', this.mark); }      // the call moves on to its load
  }
  splash(x, z, r, flat, by, fire, push, share) {                       // share = at least this much of the truck's full health: [truck, boss]
    let n = 0; for (const e of this.foes.slice()) {
      if (e.dead) continue; const d = max(0, hypot(e.x - x, e.z - z) - e.D.wid * .5); if (d > r) continue; n++;
      const k = 1 - .55 * d / r, dmg = share ? max(flat, e.max * share[e.D.boss ? 1 : 0]) : flat; if (fire) this.fire(e, dmg * .12, 2.4, by); this.knock(e, x, z, (push || 1) * k * min(1.4, dmg / 70)); this.hurt(e, dmg * k, by);
    } if (!n && by && by.kind) by.shot += flat; return n;
  }
  knock(e, x, z, f) {                                                  // a blast rocks the truck on its springs
    const m = 1 / (1 + e.D.len * .35 + (e.D.boss ? 6 : 0)), ox = e.x - x, oz = e.z - z, l = hypot(ox, oz) || 1, side = (ox * e.dz - oz * e.dx) / l, fore = (ox * e.dx + oz * e.dz) / l; e.rollV -= side * f * m * 9; e.pitV -= fore * f * m * 5;
  }
  fire(e, dps, secs, by) { if (e.burnT <= 0 || dps >= e.burn) { e.burn = dps; e.lit = by || null; } e.burnT = max(e.burnT, secs); if (e.tar > 0) { e.tar = 0; e.burn += 14; this.emit('ignite', e); } }
  lightTar(x, z, r) { for (const p of this.pools) if (!p.lit && hypot(p.x - x, p.z - z) < p.r + r) { p.lit = true; p.t = max(p.t, 4); this.emit('poolLit', p); } }
  // ---- your two big moves
  hotDrop(x, z) {
    if (this.power < 40) return false; this.power -= 40; let e = null, near = 1.5; for (const o of this.foes) { const d = o.dead || o.s < 0 ? 99 : hypot(o.x - x, o.z - z) - max(o.D.wid, o.D.len * .8) * .5; if (d < near) { near = d; e = o; } } if (e) ({ x, z } = this.lead(null, e, .9)); this.emit('dropCalled', { x, z });      // a tap on a truck means this truck: the load needs a second to come down, so it aims where the truck will be
    for (let i = 0; i < 7 + this.k.load; i++) { const a = i * 2.4, r = i ? 1.9 * sqrt(i / 6) : 0, px = x + cos(a) * r, pz = z + sin(a) * r; this.calls.push({ t: this.t + .75 + i * .11, f: () => { this.splash(px, pz, 2.3, 120 + this.wave * 14, this.side.drop, true, 1.6, DROP); this.lightTar(px, pz, 2.3); this.emit('dropHit', { x: px, y: this.deck(px, pz), z: pz, i }); } }); }
    return true;
  }
  steamroll() {
    if (this.power < 100 || this.crusher) return false; this.power = 0; const ri = this.roads.length > 1 && this.foes.filter((e) => e.road).length > this.foes.length / 2 ? 1 : 0;
    this.roller(ri, this.k.pass); this.emit('crusher', this.crusher); return true;
  }
  roller(road, more) { this.crusher = { road, more, s: this.roads[road].len, x: 0, z: 0, yaw: 0, roll: 0 }; }
  // ---- one tick
  step(dt) {
    if (this.state === 'won' || this.state === 'lost') { this.t += dt; return; }
    this.t += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    while (this.queue.length && this.queue[0].at <= this.t && !this.hold) { const q = this.queue.shift(); this.spawn(q.kind, q.road); }      // hold = the patrol car wants to turn in first
    for (let i = this.calls.length - 1; i >= 0; i--) if (this.calls[i].t <= this.t) this.calls.splice(i, 1)[0].f();
    this.throwT -= dt; this.helpers(dt); this.traffic(dt); this.moveFoes(dt); this.movePools(dt); this.moveShots(dt); for (const t of this.towers) this.runTower(t, dt); if (this.crusher) this.runCrusher(dt);
    if (this.foes.some((e) => e.dead)) this.foes = this.foes.filter((e) => !e.dead);
    if (this.lives <= 0) { this.lives = 0; this.state = 'lost'; this.emit('lost'); return; }
    if (this.state === 'wave' && !this.queue.length && !this.foes.length && !this.calls.length) {
      if (this.calm) { const pay = this.calmPay(); this.cash += pay; this.row++; this.emit('calm', { pay, row: this.row }); }
      if (this.wave >= this.L.waves.length && !this.extra) { this.state = 'won'; this.stars = stars(this.lives, this.full, this.again); this.emit('won', this.stars); return; }
      const b = 24 + this.wave * 7; this.cash += b; this.state = 'build'; this.next = 14; this.emit('cleared', b);
    }
    if (this.state === 'build' && this.wave > 0 && !this.wait) { this.next -= dt; if (this.next <= 0) { this.next = 0; this.startWave(); } }
  }
  bendK(e) { const r = this.roads[e.road], i = clamp(Math.round(e.s / r.step), 0, r.k.length - 1); return 1 / clamp(1 - r.k[i] * e.lane, .45, 1.8); }      // the inside of a bend is shorter: same speed on the lane, more progress along the road
  body(e, ahead, o) {                                                  // the truck as a row of circles, where it is now or a little further on
    const D = e.D, r = this.roads[e.road], w = D.wid / 2, half = D.len / 2 - w, n = Math.max(2, Math.ceil(half * 2 / (D.wid * .8)) + 1), s = e.s + (ahead ? ahead * this.bendK(e) : 0), go = e.slope * ahead, u = e.lane + (abs(go) < abs(e.want - e.lane) ? go : ahead ? e.want - e.lane : 0); o.length = n * 2; o.r = w;
    const lane = (q) => u + e.slope * (q - s) + (e.amp ? sin(q * .66 + e.road * 2) * e.amp : 0);
    if (D.rig) { for (let i = 0; i < n; i++) { const d = half - half * 2 * i / (n - 1), c = at(r, s + d, A); o[i * 2] = c.x - c.dz * u * (d > 0 ? 1 : .4); o[i * 2 + 1] = c.z + c.dx * u * (d > 0 ? 1 : .4); } return o; }
    const h = D.len * .36, a = at(r, s + h, A), p = lane(s + h), ax = a.x - a.dz * p, az = a.z + a.dx * p, b = at(r, s - h, B), q = lane(s - h), bx = b.x - b.dz * q, bz = b.z + b.dx * q, l = hypot(ax - bx, az - bz) || 1, X = (ax + bx) / 2, Z = (az + bz) / 2, dx = (ax - bx) / l, dz = (az - bz) / l;
    for (let i = 0; i < n; i++) { const d = half - half * 2 * i / (n - 1); o[i * 2] = X + dx * d; o[i * 2 + 1] = Z + dz * d; } return o;
  }
  traffic(dt) {                                                        // nobody drives through anybody: pass where there is room, yield where there is none. The one behind yields, so nobody ever waits for each other
    const M = this.merge, F = this.fork, L = [], hit = (a, b, t) => { const q = (a.r + b.r + t) ** 2; for (let i = 0; i < a.length; i += 2) for (let j = 0; j < b.length; j += 2) if ((a[i] - b[j]) ** 2 + (a[i + 1] - b[j + 1]) ** 2 < q) return true; return false; };
    for (const e of this.foes) if (!e.dead) { e.left = this.roads[e.road].len - e.s; e.key = F && e.s < F ? this.long - e.s : e.left; e.b0 = this.body(e, 0, e.b0 || []); e.b2 = this.body(e, 2.4, e.b2 || []); L.push(e); } L.sort((a, b) => a.key - b.key);
    const fork = (a, b) => F > 0 && a.road !== b.road && a.s < F && b.s < F, gap = (a, b) => fork(a, b) ? b.s - a.s : a.left - b.left, meet = (a, b) => a.road === b.road || (a.left < M && b.left < M) || fork(a, b), wide = (a, b) => (a.D.wid + b.D.wid) / 2, long = (a, b) => (a.D.len + b.D.len) / 2;
    L.forEach((e, i) => {
      const room = ROAD - .1 - e.D.wid / 2, soft = e.D.dodge ? -.2 : -.06, near = []; let b = null, beside = false; e.cap = 99;
      for (let j = i - 1; j >= 0; j--) { const o = L[j], d = gap(e, o); if (d > 11) { if (F) continue; break; } if (e.road !== o.road && (e.left > M + 7 || o.left > M + 7) && !fork(e, o)) continue; if (hypot(e.x - o.x, e.z - o.z) > long(e, o) + 3.4) continue; near.push(o); if (d - long(e, o) < 1.2 && !o.D.dodge) beside = true; }
      if (near.length) {
        for (let k = 0; k < STEPS.length && !b && (k < 2 || STEPS[k] < .35 + e.v * .6); k++) { const q = k ? this.body(e, STEPS[k], P) : e.b0; for (const o of near) if (hit(q, o.b0, soft)) { const c = k === 0 ? max(0, o.v * .5 - .1) : k === 1 ? o.v * .85 : o.v + (STEPS[k] - .45) * 1.5; if (c < e.cap) { e.cap = c; b = o; } } }
        for (const o of near) if (e.cap > o.v * .6 && hit(e.b2, o.b2, soft)) { e.cap = o.v * .6; b = b || o; }      // a bend or the merge ahead has no room for both
      }
      const free = (u) => !L.some((o) => o !== e && meet(e, o) && abs(o.lane - u) < wide(e, o) + .02 && gap(e, o) < long(e, o) + 1.2 + e.v * .5 && gap(o, e) < long(e, o) + .4);
      e.passT = (e.passT || 0) - dt; if (b) {
        if (b.v < e.D.v * .92 && e.passT <= 0) { e.passT = .35; const need = wide(e, b) + .1, lim = room + (e.D.dodge ? 1.05 : .06); let best = null; for (const u of [b.lane + need, b.lane - need]) if (abs(u) <= lim && (best === null || abs(u - e.lane) < abs(best - e.lane)) && free(u)) best = u; if (best !== null) e.want = best; }
      } else if (abs(e.want) > room && e.passT <= 0) { e.passT = .3; const u = e.want > 0 ? .62 : -.62; if (free(u)) e.want = u; }
      if (e.D.dodge) e.amp += clamp((beside || abs(e.want) > .8 ? 0 : .4) - e.amp, -dt * 2, dt);
      const step = clamp(e.want - e.lane, -1, 1) * min(2.4, .3 + e.v * .55), sl = clamp(step / max(e.v, .6), -.5, .5); e.lane += clamp(step * dt * 1.6, -abs(e.want - e.lane), abs(e.want - e.lane)); e.slope += (sl - e.slope) * min(1, dt * 7);
    });
  }
  strike(e, dt) {                                                      // they hit back: whoever is hit stands still until it is fixed (a tap) or the crew gets it going again
    const H = e.D.hit; if (e.stun > 0 || e.safe > 0 || e.s < 2) return; e.hitT = (e.hitT === undefined ? H.every * (.3 + this.rnd() * .5) : e.hitT) - dt; if (e.hitT > 0) return; if (!e.D.boss && this.throwT > 0) { e.hitT = .4; return; }
    const near = this.towers.filter((t) => !(t.jam > 0) && !(t.safe > 0) && hypot(t.x - e.x, t.z - e.z) < H.r).sort((a, b) => hypot(a.x - e.x, a.z - e.z) - hypot(b.x - e.x, b.z - e.z)).slice(0, H.n || 1); if (!near.length) { e.hitT = .5; return; }
    e.hitT = H.every; if (!e.D.boss) this.throwT = this.tough < 1 ? 3.4 : this.tough > 1 ? 1.5 : 2.1;
    if (H.kind === 'bucket') { const t = near[0]; e.swing = { t: 0, x: t.x, z: t.z }; this.calls.push({ t: this.t + .32, f: () => { if (e.dead) return; this.emit('smack', { e, t }); this.jam(t, H.out); } }); }
    else if (H.kind === 'chips') { this.emit('spray', e); this.calls.push({ t: this.t + .4, f: () => { if (!e.dead) for (const t of near) this.jam(t, H.out); } }); }
    else near.forEach((t, i) => this.calls.push({ t: this.t + i * .3, f: () => { if (e.dead) return; const T = .95, s = { kind: H.kind, x: e.x, y: 1.5 + e.y, z: e.z, tx: t.x, tz: t.z, to: t, out: H.out, life: T, id: this.id++ }; s.vx = (t.x - s.x) / T; s.vz = (t.z - s.z) / T; s.vy = (.6 - s.y + 7 * T * T) / T; this.shots.push(s); this.emit('thrown', s); } }));
  }
  moveFoes(dt) {
    for (const e of this.foes) {
      if (e.dead) continue; e.slowT -= dt; e.stun -= dt; e.safe -= dt; if (e.stun <= 0) e.rush -= dt; e.tar -= dt; e.flash = max(0, e.flash - dt * 5); e.heat = max(0, e.heat - dt * .8);
      if (e.burnT > 0) { e.burnT -= dt; this.hurt(e, e.burn * dt + .0001, e.lit, true); if (e.dead) continue; }
      if (e.D.floor && !e.mad && e.hp < e.max * .4) { e.mad = true; this.emit('mad', e); } if (e.D.hit) this.strike(e, dt); if (e.swing && (e.swing.t += dt) > 1.1) e.swing = null;
      const from = e.s, want = min(this.cop ? this.behind(e) : e.cap, this.herd ? this.halt(e) : 99, e.stun > 0 ? 0 : e.D.v * (e.D.boss ? 1 : this.L.pace || 1) * (e.slowT > 0 ? e.slow : 1) * (e.rush > 0 ? 2.1 : e.mad ? e.D.floor : 1) * (this.zoneOn ? this.zoneK(e) : 1) * this.placeK(e)), a = want > e.v && !e.D.dodge ? 3 : 9, was = e.v; e.v += clamp(want - e.v, -a * dt, a * dt);
      e.s += e.v * dt * this.bendK(e); e.dist += e.v * dt; this.pose(e); if (this.L.bumps) this.jolt(e, from);
      e.pitV += (-(e.v - was) / max(dt, .001) * .012 - e.pit * 60 - e.pitV * 7) * dt; e.pit += e.pitV * dt; e.rollV += (e.turn / max(dt, .001) * e.v * .55 - e.roll * 55 - e.rollV * 5) * dt; e.roll = clamp(e.roll + e.rollV * dt, -.5, .5); e.pit = clamp(e.pit, -.35, .35);
      if (e.D.heal && (e.healT = (e.healT || 0) - dt) <= 0) { e.healT = 1; let n = 0; for (const o of this.foes) if (o !== e && !o.dead && o.hp < o.max && hypot(o.x - e.x, o.z - e.z) < 4.5) { o.hp = min(o.max, o.hp + e.D.heal * (1 + this.wave * .1)); n++; this.emit('heal', o); } }
      if (e.s > this.roads[e.road].len - 2.2) { e.dead = true; this.lives -= e.D.hurt; this.hits++; this.emit('breach', e); }
    }
  }
  zoneK(e) { const Z = this.L.zone, f = e.s / this.roads[e.road].len, [a, b] = Z.at[e.road]; return f < a || f > b || e.D.dodge ? 1 : e.D.boss ? lerp(Z.k, 1, .5) : Z.k; }      // the school beacons: everyone slows down but the runaway pickups
  placeK(e) {                                                          // what else the place does to their speed: a climb, a way down, a speed bump, a snow squall
    let k = this.snowOn ? this.L.snow.k : 1; if (e.tilt) k *= e.tilt > 0 ? 1 - e.tilt * 1.2 : 1 - e.tilt * .8;
    if (this.L.bumps && !e.D.dodge) { const h = e.D.len * .36; for (const b of this.roads[e.road].bumps) if (e.s + h > b - 1.1 && e.s - h < b + .2) return k * (e.D.boss ? .62 : .4); } return k;
  }
  jolt(e, from) {                                                      // an axle goes over the bump and the truck rocks. The runaway pickups do not brake: they fly
    const h = e.D.len * .36; for (const b of this.roads[e.road].bumps) { if (e.s + h >= b && from + h < b) { e.pitV -= e.D.dodge ? 2 : .95; if (e.D.dodge) this.emit('hop', e); } if (e.s - h >= b && from - h < b) e.pitV += e.D.dodge ? 1.4 : .95; }
  }
  deck(x, z, like) {                                                   // how high the road is at a point of the plan. Where it crosses itself: the bridge, or the one closest to like
    let y = 0, d0 = 99; for (const r of this.roads) if (r.h) for (let i = 0; i < r.pts.length; i++) if (hypot(r.pts[i][0] - x, r.pts[i][1] - z) < ROAD) { const d = like === undefined ? -r.h[i] : abs(r.h[i] - like); if (d < d0) { d0 = d; y = r.h[i]; } } return y;
  }
  patrol(dt, on) {                                                     // the rolling slowdown: a patrol car rolls down the road at its own pace
    const K = this.L.patrol; let c = this.cop; this.hold = false; if (!c) { if (!on || (this.copT -= dt) > 0) return; this.hold = true; if (this.foes.some((o) => !o.dead && o.s - o.D.len / 2 < 1 && o.s + o.D.len / 2 > -6)) return; this.hold = false; c = this.cop = { road: 0, s: -4, v: K.v, lane: 0, x: 0, y: 0, z: 0, dx: 0, dz: 1, yaw: 0, dist: 0 }; this.emit('patrol', c); }
    const r = this.roads[c.road], X = this.crusher, off = X && X.road === c.road && X.s - c.s < 10 && X.s - c.s > -4 ? 2.6 : 0; let room = 99, vo = 0; for (const o of this.foes) if (!o.dead && o.road === c.road && !o.D.dodge && o.s > c.s) { const d = o.s - o.D.len / 2 - c.s - 1.5; if (d < room) { room = d; vo = o.v; } }
    const want = min(on ? K.v : 5, room < .5 ? vo * .8 : room < 4 ? vo + room : 99); c.v += clamp(want - c.v, -8 * dt, 3 * dt); c.s += c.v * dt; c.dist += c.v * dt; c.lane += clamp(off - c.lane, -3.6 * dt, 3.6 * dt); const p = at(r, c.s, A); c.dx = p.dx; c.dz = p.dz; c.x = p.x - p.dz * c.lane; c.z = p.z + p.dx * c.lane; c.y = hAt(r, c.s); c.yaw = atan2(p.dx, p.dz); if (c.s > r.len - .6) { this.cop = null; this.copT = K.every; this.emit('patrolGone', c); }      // the steamroller comes: over to the shoulder
  }
  behind(e) {                                                          // nobody passes the patrol, only the runaway pickups squeeze by
    const c = this.cop, d = c.s - 1.5 - e.s - e.D.len / 2; if (e.road !== c.road || d > 7 || e.s > c.s + 3.4) return e.cap; if (e.D.dodge) { e.want = e.lane < 0 ? -1.16 : 1.16; e.passT = .4; return e.cap; }
    return e.s > c.s ? e.cap : min(e.cap, d < .3 ? c.v * .75 : c.v + (d - .3) * 1.4);
  }
  cows(dt, on) {                                                       // the herd changes pastures: it waits for a gap, then it walks over
    const r = this.roads[0], X = this.crusher; let h = this.herd; if (!h) { if (!on || (this.herdT -= dt) > 0) return; const n = this.herdN++ % r.herd.length; h = this.herd = { n, s: r.herd[n], t: 0, go: false }; this.emit('herd', h); }
    if (!h.go) { if (this.foes.some((e) => !e.dead && abs(e.s - h.s) < e.D.len / 2 + 1.7) || (X && abs(X.s - h.s) < 7)) return; h.go = true; this.emit('cross', h); } else if ((h.t += dt) > this.L.herd.secs) { this.herd = null; this.herdT = this.L.herd.every; this.emit('herdGone', h); }
  }
  halt(e) { const d = this.herd.s - 2.2 - e.s - e.D.len / 2; return d < (this.herd.go ? -1.9 : -.5) || d > 7 ? 99 : max(0, d * 1.6); }      // how fast it may still go with the herd ahead: whoever is through drives on
  helpers(dt) {                                                        // what the place itself does while trucks are coming
    const Z = this.L.zone, K = this.L.crane, on = this.state === 'wave', N = this.L.snow; if (this.L.patrol) this.patrol(dt, on); if (this.L.herd) this.cows(dt, on);
    if (N) { if (!on) { if (this.snowOn) { this.snowOn = false; this.emit('snow', false); } this.snowT = N.first; } else if ((this.snowT -= dt) <= 0) { this.snowOn = !this.snowOn; this.snowT = this.snowOn ? N.on : N.off; this.emit('snow', this.snowOn); } }
    if (Z) { if (!on) { if (this.zoneOn) { this.zoneOn = false; this.emit('zone', false); } this.zoneT = 3; } else if ((this.zoneT -= dt) <= 0) { this.zoneOn = !this.zoneOn; this.zoneT = this.zoneOn ? Z.on : Z.off; this.emit('zone', this.zoneOn); } }
    if (K && on && (this.craneT -= dt) <= 0) {                           // the tower crane picks the toughest truck it can reach and lets a bundle of steel go
      let e = null; for (const o of this.foes) if (!o.dead && o.safe <= 0 && o.s > 4 && o.s < this.roads[o.road].len - 7 && hypot(o.x - K.x, o.z - K.z) < K.r && (!e || o.hp > e.hp)) e = o; if (!e) { this.craneT = .5; return; } this.craneT = K.every;
      const d = { e, x: e.x, z: e.z, k: K }; this.emit('crane', d); this.calls.push({ t: this.t + 1.9, f: () => { if (!e.dead) Object.assign(d, this.lead(null, e, .5)); this.emit('craneDrop', d); } }, { t: this.t + 2.4, f: () => { this.emit('craneHit', d); this.splash(d.x, d.z, 2.5, K.dmg * (1 + this.wave * .1), this.side.crane, false, 2); } });
    }
  }
  movePools(dt) {
    for (const p of this.pools) {
      p.t -= dt; for (const e of this.foes) if (!e.dead && hypot(e.x - p.x, e.z - p.z) < p.r + e.D.wid * .5 && abs(e.y - p.y) < 1.5) {
        if (!p.wet) { p.wet = true; p.by.hit++; }
        if (p.lit) this.fire(e, 16 + p.dmg * 2.2, 1.2, p.by); if (!p.lit || p.hold) { const s = e.D.boss ? lerp(p.slow, 1, .5) : p.slow; if (e.slowT <= 0 || s < e.slow) e.slow = s; e.slowT = .35; if (!p.lit) e.tar = 2.5; if (p.soft >= e.soft || !(e.tar > 0)) { e.soft = p.soft; e.softBy = p.by; } if (p.dmg) this.hurt(e, p.dmg * dt, p.by, true); if (e.burnT > 0 && !p.lit) { p.lit = true; p.t = max(p.t, 4); this.emit('poolLit', p); } }
      }
      if (p.lit) for (const q of this.pools) if (!q.lit && hypot(q.x - p.x, q.z - p.z) < q.r + p.r - .3 && p.t < 3.6) { q.lit = true; q.t = max(q.t, 4); this.emit('poolLit', q); }
    }
    if (this.pools.some((p) => p.t <= 0)) this.pools = this.pools.filter((p) => p.t > 0 || (this.emit('poolGone', p), false));
  }
  pick(t, S) {                                                         // who to shoot
    const k = this.mark; if (k && !k.dead && k.s >= 0) { const d = hypot(k.x - t.x, k.z - t.z) - k.D.wid * .4; if (d <= S.r && !(S.min && d < S.min)) return k; }
    let best = null, score = -1e9; const y = this.roads;
    for (const e of this.foes) {
      if (e.dead || e.s < 0) continue; const d = hypot(e.x - t.x, e.z - t.z) - e.D.wid * .4; if (d > S.r || (S.min && d < S.min)) continue;
      const left = e.s - y[e.road].len; let v = t.aim === 'strong' ? e.hp : t.aim === 'close' ? -d : left; if (t.kind === 'tack' && e.slowT > 0) v -= 30; if (v > score) { score = v; best = e; }
    } return best;
  }
  lead(t, e, secs) { const s = e.s + e.v * secs * this.bendK(e), o = at(this.roads[e.road], s, C); const u = this.laneAt(e, s); return { x: o.x - o.dz * u, y: hAt(this.roads[e.road], s), z: o.z + o.dx * u }; }
  runTower(t, dt) {
    const S = (this.snowOn ? this.Tn[t.kind] : this.T[t.kind].lv)[t.lv], G = this, on = this.state === 'wave'; if (on) t.shift += dt; t.safe = max(0, (t.safe || 0) - dt); if (t.jam > 0) { t.jam -= dt; t.heat = max(0, t.heat - dt * 2); t.spin = max(0, t.spin - dt * 2); t.kick = max(0, t.kick - dt * 6); t.hinge = max(0, t.hinge - dt * .7); if (t.jam <= 0) { t.safe = 2.5; this.emit('fixed', { t }); } return; } t.cd -= dt; t.kick = max(0, t.kick - dt * 6); t.hinge = max(0, t.hinge - dt * .7);
    if (!t.foe || t.foe.dead || hypot(t.foe.x - t.x, t.foe.z - t.z) - t.foe.D.wid * .4 > S.r + .2 || (S.min && hypot(t.foe.x - t.x, t.foe.z - t.z) < S.min) || (t.look = (t.look || 0) - dt) <= 0) { t.foe = this.pick(t, S); t.look = .35; }
    const e = t.foe; t.on = !!e; if (e && on) t.busy += dt; if (!e) { t.heat = max(0, t.heat - dt * 1.6); t.spin = max(0, t.spin - dt * 1.4); t.beam = t.beams = null; t.flame = false; if (t.kind === 'telehandler') t.charge = 0; return; }
    let aim = e; if (t.kind === 'dump') aim = this.lead(t, e, 1.25); else if (t.kind === 'tack') aim = this.lead(t, e, .75);
    const want = atan2(aim.x - t.x, aim.z - t.z), off = wrap(want - t.yaw), rate = (t.kind === 'dump' ? 2.4 : t.kind === 'telehandler' ? 3 : 7) * dt; t.yaw = wrap(t.yaw + clamp(off, -rate, rate)); const ready = abs(off) < .16, dist = hypot(aim.x - t.x, aim.z - t.z); t.dist = dist;
    if (t.kind === 'excavator') {
      if (!ready) { t.heat = max(0, t.heat - dt); t.beam = null; return; } if (t.beam !== e) { t.heat *= KEEP; t.beam = e; }
      t.heat = min(1, t.heat + dt * .55); e.heat = min(1, e.heat + dt * 2.4); this.hurt(e, S.dmg * (.45 + 1.15 * t.heat) * dt, t, true); if (t.heat > .5) { this.fire(e, 6 + 4 * t.lv, .4, t); this.lightTar(e.x, e.z, 0); }
      if (S.beams) { t.beams = this.foes.filter((o) => o !== e && !o.dead && o.s >= 0 && hypot(o.x - t.x, o.z - t.z) - o.D.wid * .4 < S.r).sort((a, b) => hypot(a.x - e.x, a.z - e.z) - hypot(b.x - e.x, b.z - e.z)).slice(0, S.beams - 1); for (const o of t.beams) { o.heat = min(1, o.heat + dt * 2.4); this.hurt(o, S.dmg * .7 * (.45 + 1.15 * t.heat) * dt, t, true); } } return;
    }
    if (t.kind === 'flamer') {
      t.flame = ready; if (!ready) return; for (const o of this.foes.slice()) { if (o.dead) continue; const px = o.x - t.x, pz = o.z - t.z, d = max(0, hypot(px, pz) - o.D.wid * .4); if (d > S.r || abs(wrap(atan2(px, pz) - t.yaw)) > S.cone) continue; o.heat = min(.7, o.heat + dt * 2); this.fire(o, 5 + S.dmg * .07, 1.4, t); this.hurt(o, S.dmg * (1.15 - .4 * d / S.r) * dt, t, true); } this.lightTar(t.x + sin(t.yaw) * S.r * .6, t.z + cos(t.yaw) * S.r * .6, 1.2); return;
    }
    if (t.kind === 'skid') { t.spin = min(1, t.spin + dt * 2.2); if (t.spin < .55 || !ready || t.cd > 0) return; t.cd = max(t.cd, -dt) + 1 / S.rate; t.kick = 1; const miss = !!e.D.dodge && this.rnd() < e.D.dodge; if (!miss) { if (S.burn) this.fire(e, S.burn, 1.3, t); this.hurt(e, S.dmg, t); } else t.shot += S.dmg; this.emit('gun', { t, e, miss }); return; }
    if (t.kind === 'telehandler') { t.charge = min(1, (t.charge || 0) + dt * 1.1); if (!ready || t.cd > 0 || t.charge < 1) return; t.charge = 0; }
    if (t.cd > 0 || !ready) return; t.cd = max(t.cd, -dt) + 1 / S.rate; t.kick = 1;      // what is left of this step counts for the next shot: a slow phone's gun is no weaker
    switch (t.kind) {
      case 'service': for (let i = 0; i < S.n; i++) this.calls.push({ t: this.t + i * (S.n > 5 ? .07 : .11), f: () => { const tg = t.foe && !t.foe.dead ? t.foe : e, a = t.yaw, sd = (i % 2 ? 1 : -1) * .32; t.kick = 1; const s = { kind: 'rocket', x: t.x + cos(a) * sd + sin(a) * .5, y: 1.75, z: t.z - sin(a) * sd + cos(a) * .5, vx: sin(a) * 6 + (G.rnd() - .5) * 3, vy: 5 + G.rnd() * 2.5, vz: cos(a) * 6 + (G.rnd() - .5) * 3, e: tg, tx: tg.x, tz: tg.z, by: t, S, life: 3, id: G.id++, w: G.rnd() * 6 }; G.shots.push(s); G.emit('launch', s); } }); break;
      case 'tack': { const T = .75, s = { kind: 'tar', x: t.x + sin(t.yaw) * .9, y: 1.6, z: t.z + cos(t.yaw) * .9, tx: aim.x, ty: aim.y, tz: aim.z, by: t, S, life: T, id: this.id++ }; s.vx = (aim.x - s.x) / T; s.vz = (aim.z - s.z) / T; s.vy = (aim.y - s.y + .5 * 14 * T * T) / T; this.shots.push(s); this.emit('launch', s); break; }
      case 'dump': { t.hinge = 1; const T = 1.25, s = { kind: 'mortar', x: t.x, y: 2.4, z: t.z, tx: aim.x, ty: aim.y, tz: aim.z, by: t, S, life: T, id: this.id++ }; s.vx = (aim.x - s.x) / T; s.vz = (aim.z - s.z) / T; s.vy = (aim.y - s.y + .5 * 14 * T * T) / T; this.shots.push(s); this.emit('launch', s); break; }
      case 'roller': this.emit('quake', t); for (const o of this.foes.slice()) if (!o.dead && hypot(o.x - t.x, o.z - t.z) - o.D.wid * .4 < S.r) { if (!o.D.boss) o.stun = max(o.stun, S.stun); else if (S.boss) o.stun = max(o.stun, S.boss); this.knock(o, t.x, t.z, 1.1); this.hurt(o, S.dmg, t); } break;
      case 'grader': { const hit = [], line = [t]; let c = e; while (c && hit.length <= S.jumps) { hit.push(c); line.push({ x: c.x, z: c.z, e: c }); let n = null, bd = S.stun ? 4.4 : 3.6; for (const o of this.foes) if (!o.dead && !hit.includes(o)) { const d = hypot(o.x - c.x, o.z - c.z); if (d < bd) { bd = d; n = o; } } c = n; } this.emit('arc', { t, line }); hit.forEach((o, i) => { o.slow = min(o.slowT > 0 ? o.slow : 1, .7); o.slowT = max(o.slowT, .5); if (S.stun && !o.D.boss) o.stun = max(o.stun, S.stun); this.hurt(o, S.dmg * Math.pow(S.stun ? .9 : .83, i), t, true); }); break; }
      case 'telehandler': { const a = t.yaw, ux = sin(a), uz = cos(a), R = S.r + 3; const got = []; for (const o of this.foes.slice()) { if (o.dead) continue; const px = o.x - t.x, pz = o.z - t.z, f = px * ux + pz * uz; if (f > 0 && f < R && abs(px * uz - pz * ux) < o.D.wid * .5 + .55) { got.push({ x: o.x, y: o.y, z: o.z, f }); this.knock(o, t.x, t.z, 1.6); this.hurt(o, S.dmg, t, true); if (S.blast) this.calls.push({ t: this.t + .05 + f * .012, f: () => { this.splash(o.x, o.z, S.blast, S.dmg * .3, t, true); this.emit('boom', { x: o.x, y: .5 + o.y, z: o.z, size: 1, kind: 'rocket' }); } }); } } this.emit('rail', { t, ux, uz, R, got }); break; }
      case 'saw': for (let i = 0; i < S.n; i++) this.calls.push({ t: this.t + i * .24, f: () => { const o = !e.dead ? e : t.foe; if (!o || t.jam > 0) return; t.kick = 1; const x = t.x + sin(t.yaw) * 1.4, z = t.z + cos(t.yaw) * 1.4, s = { kind: 'saw', road: o.road, s: o.s + o.v * .4 + o.D.len * .5 + 1, lane: o.lane, from: [x, 1.7, z], x, y: 1.7, z, vx: sin(t.yaw), vy: 0, vz: cos(t.yaw), fly: 0, by: t, S, left: S.hits, hit: new Set(), life: 3.4, id: this.id++ }; this.shots.push(s); this.emit('launch', s); } }); break;
    }
  }
  moveShots(dt) {
    for (const s of this.shots) {
      s.life -= dt; if (s.kind === 'saw') { this.runSaw(s, dt); continue; }
      if (s.kind === 'rocket') {
        if (!s.e.dead && !s.lost) { s.tx = s.e.x; s.tz = s.e.z; s.ty = s.e.y; if (s.e.D.dodge && !s.sure && hypot(s.tx - s.x, s.tz - s.z) < 2.6) { if (this.rnd() < s.e.D.dodge) { const q = this.rnd() < .5 ? 2.4 : -2.4; s.lost = true; s.tx += s.e.dz * q; s.tz -= s.e.dx * q; } else s.sure = true; } }      // a swerve at the last moment: the rocket goes into the ditch
        const dx = s.tx - s.x, dy = .5 + (s.ty || 0) - s.y, dz = s.tz - s.z, d = hypot(dx, dy, dz) || 1, k = min(1, dt * (3.2 + (3 - s.life) * 7)), sp = min(17, 8 + (3 - s.life) * 14), w = sin(this.t * 9 + s.w) * 2.2;
        s.vx = lerp(s.vx, dx / d * sp + w * dz / d, k); s.vy = lerp(s.vy, dy / d * sp, k); s.vz = lerp(s.vz, dz / d * sp - w * dx / d, k); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        if (d < .75 || s.y < .1 || s.life <= 0) { s.done = true; this.splash(s.x, s.z, s.S.splash, s.S.dmg, s.by, false); this.lightTar(s.x, s.z, .6); this.emit('boom', { x: s.x, y: max(.3, s.y), z: s.z, size: .62 + s.by.lv * .1, kind: 'rocket' }); }
      } else {
        s.vy -= 14 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.life > 0) continue; s.done = true;
        if (s.to) { this.emit('bonk', s); if (hypot(s.to.x - s.tx, s.to.z - s.tz) < .3) this.jam(s.to, s.out); }
        else if (s.kind === 'tar') { const p = { id: s.id, x: s.tx, y: s.ty, z: s.tz, r: s.S.pool, slow: s.S.slow, soft: s.S.soft, dmg: s.S.dmg, t: 4.6, by: s.by, lit: !!s.S.lit, hold: !!s.S.lit }; this.pools.push(p); s.by.shot++; this.emit('pool', p); if (this.pools.length > 40) this.pools[0].t = 0; }
        else { this.emit('boom', { x: s.tx, y: .3 + s.ty, z: s.tz, size: 1.5 + s.by.lv * .28, kind: 'mortar' }); this.splash(s.tx, s.tz, s.S.splash, s.S.dmg, s.by, true, 1.5); this.lightTar(s.tx, s.tz, s.S.splash * .7); for (let i = 0; i < (s.S.bits || 0); i++) { const a = i * 1.05 + s.id, r = 1.9 + (i % 2) * 1.1, x = s.tx + cos(a) * r, z = s.tz + sin(a) * r; this.calls.push({ t: this.t + .26 + i * .055, f: () => { this.emit('boom', { x, y: .3 + this.deck(x, z, s.ty), z, size: .95, kind: 'mortar' }); this.splash(x, z, 1.9, s.S.dmg * .34, s.by, true); } }); } }
      }
    }
    if (this.shots.some((s) => s.done)) this.shots = this.shots.filter((s) => !s.done);
  }
  runSaw(s, dt) {                                                      // off the machine, onto the road, then up the road against the traffic. It leans toward the next truck; on a boss it digs in
    const r = this.roads[s.road], by = s.by; if (s.fly < 1) { s.fly = min(1, s.fly + dt / .4); const p = at(r, s.s, A), k = s.fly; s.x = lerp(s.from[0], p.x - p.dz * s.lane, k); s.z = lerp(s.from[2], p.z + p.dx * s.lane, k); s.y = lerp(s.from[1], .6 + hAt(r, s.s), k) + sin(k * PI) * 1.2; return; }
    if (s.grind) { const o = s.grind; s.dig -= dt; if (o.dead || s.dig <= 0) { s.done = true; return; } s.s = o.s + o.D.len * .5 + .1; this.hurt(o, s.S.dmg * 4.2 * dt, by, true); this.emit('cut', { s, e: o, grind: true }); }
    else { s.s -= 10.5 * dt; let n = null; for (const o of this.foes) if (!o.dead && o.road === s.road && !s.hit.has(o.id) && o.s < s.s + 1 && o.s > s.s - 7 && (!n || o.s > n.s)) n = o; if (n) s.lane += clamp(n.lane - s.lane, -5 * dt, 5 * dt);
      for (const o of this.foes.slice()) if (!o.dead && !s.hit.has(o.id) && (o.road === s.road ? abs(o.s - s.s) < o.D.len * .5 && abs(o.lane - s.lane) < o.D.wid * .5 + .5 : hypot(o.x - s.x, o.z - s.z) < 1)) { s.hit.add(o.id); this.knock(o, s.x, s.z, 1); this.hurt(o, s.S.dmg, by, true); this.emit('cut', { s, e: o }); if (o.D.boss && !o.dead) { s.grind = o; s.dig = .8; break; } if (--s.left <= 0) { s.done = true; return; } } }
    const p = at(r, s.s, A); s.x = p.x - p.dz * s.lane; s.z = p.z + p.dx * s.lane; s.y = .6 + hAt(r, s.s) + (this.herd && this.herd.go ? 2.2 * max(0, 1 - abs(s.s - this.herd.s) / 3) : 0); s.vx = -p.dx; s.vz = -p.dz; if (s.s < 1 || s.life <= 0) s.done = true;
  }
  runCrusher(dt) {
    const c = this.crusher, r = this.roads[c.road]; const h = this.herd, go = h && h.go && c.s > h.s && c.s < h.s + 4 ? 0 : 7.5 * dt; c.s -= go; const p = at(r, c.s, A); c.x = p.x; c.z = p.z; c.y = hAt(r, c.s); c.tilt = r.h ? Math.atan((hAt(r, c.s - 1) - hAt(r, c.s + 1)) / 2) : 0; c.yaw = atan2(-p.dx, -p.dz); c.roll += go;
    for (const e of this.foes.slice()) if (!e.dead && hypot(e.x - c.x, e.z - c.z) < 1.9 + e.D.len * .3 && abs(e.y - c.y) < 1.5) { if (e.D.boss) { if (!e.rolled || this.t - e.rolled > 2) { e.rolled = this.t; e.stun = 1.2; this.knock(e, c.x, c.z, 4); this.emit('boom', { x: (e.x + c.x) / 2, y: .8 + c.y, z: (e.z + c.z) / 2, size: 1.8, kind: 'ram' }); this.hurt(e, e.max * .22, this.side.roll, true); } } else { this.side.roll.dealt += e.hp; this.kill(e, this.side.roll, true); } }
    this.emit('crushMove', c); if (c.s < -5) { this.crusher = null; this.emit('crusherGone'); if (c.more && (this.foes.length || this.queue.length)) { this.roller(this.roads.length > 1 ? 1 - c.road : 0, c.more - 1); this.emit('pass', this.crusher); } }      // second pass: where there are two roads it takes the other one
  }
}
const A = {}, B = {}, C = {};
// numbers to turn: the hands-off bonus [dollars, dollars a wave, more for each one in a row, at most so many], what one of the seven loads of a Hot Drop takes [off a truck, off a boss], how much heat the laser keeps when it takes the next truck, the most cones for staying under the machine budget (Laborer to Superintendent)
const CALM = [5, 2, .25, 6], DROP = [.2, .022], KEEP = .7, CREDIT = [2, 3, 4, 5], WORK = [.3, .4, .5];
// ---- how strong is a machine? Trucks that cannot be wrecked drive past it on a straight road, at the speed of a pickup, by the very rules of the game
const STRIP = { roads: [[[0, -40], [0, -20], [0, 0], [0, 20], [0, 40]]], half: [20, 50], cash: 0, lives: 1e6, waves: [], kit: [] }, PAST = [['pickup', 1], ['dumpsingle', 1], ['paver', 1], ['pickup', 6]], known = {};
function strength(kind, lv, who, perk) {                               // who drives past: 0 a pickup, 1 a dump truck (armor 4), 2 a boss (armor 7), 3 a line of six pickups. Returns [damage a second in reach, damage in the whole pass]
  const P = Object.assign({ dmg: 1, reach: 1 }, perk), key = [kind, lv, who, P.dmg, P.reach].join(), [foe, n] = PAST[who]; if (known[key]) return known[key];
  const g = new Game(STRIP, null, 5, 1, P), D = TOWERS[kind], S = g.T[kind].lv[lv]; g.put(kind, ROAD + SQ * D.sq / 2, 0); const t = g.towers[0]; t.lv = lv; g.state = 'wave'; g.wave = 1; const near = (e) => !e.dead && hypot(e.x - t.x, e.z - t.z) - e.D.wid * .4 <= S.r;
  for (let i = 0; i < n; i++) { const e = g.spawn(foe, 0, g.roads[0].len / 2 - S.r - 1.5 - i * 3.6); e.D = Object.assign({}, e.D, { hit: null, floor: 0, v: 3.1 }); e.hp = e.max = 1e9; e.v = 3.1; }
  let on = 0, was = 0, idle = 0; for (let k = 0; k < 1500 && idle < 1.5; k++) { g.step(.04); if (g.foes.some(near)) { on += .04; idle = 0; was = 1; } else if (was) idle += .04; } return known[key] = [t.dealt / max(on, .1), t.dealt];
}
root.SIM = { hAt, stars, HARD, SUPER, OVER, MARK, CALM, DROP, CREDIT, WORK, TOWERS, FOES, LEVELS, strength, Game, buildRoad, at, ROAD, SQ, clamp, lerp, wrap };
if (typeof module !== 'undefined') module.exports = root.SIM;
})(typeof window !== 'undefined' ? window : globalThis);
