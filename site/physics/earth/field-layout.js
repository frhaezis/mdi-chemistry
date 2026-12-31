// Neighbours are placed in local half-widths, half-heights and half-depths.
// The last values set roll relative to the centre, scale, pitch and yaw.
// Slots stay stable when the population changes. Small offsets in depth
// keep two adjacent cells from occupying the same optical section.
const rods=[
 [[-1.95,.49,-.86,1.18,.87,.58,-.26],[1.97,-.38,-.24,2.13,.94,-.87,.29],
  [.46,3.10,-1.7,-.43,.93,-.45,.23],[-.44,-3.04,.28,2.67,.88,.37,-.31]],
 [[.19,3.55,-.11,2.38,.85,.67,.13],[-.26,-3.38,-.54,.22,.93,-.79,.32],
  [-.29,7.36,-.43,.14,.92,.89,.30],[.28,-7.45,.23,2.32,.81,.38,.42]]
];
const plankton=[
 [[-2.20,-.26,-1.24,1.93,.89,-.62,.29],[2.12,.54,.39,-1.13,.95,.52,.56],
  [-1,2.45,.25,2.78,.81,-.32,-.22],[.88,-2.62,-.51,-.14,.86,.37,.11]],
 [[.35,-2.82,-.6,2.03,.86,.31,.36],[-.57,2.59,-.34,-.67,.94,-.49,-.66],
  [-.64,-5.47,.45,-.35,.93,.58,.21],[.63,5.4,-1.13,.58,.93,-.81,.17]]
];
// Spongy mesophyll. Air spaces remain visible between the cell walls.
const leaf=[
 [-1.94,-.41,-.49,-.17,.92,-.31,.17],[1.99,.18,-.34,.10,.95,.37,-.28],
 [-.53,2.13,-.41,-.39,.87,-.52,.19],[.62,-2.14,-.24,-.42,.97,.56,.11]
];
// The free end of each hypha faces towards the centre of the preparation.
// The opposite end continues beyond the septum into the mycelium.
const hyphae=[
 [-1.74,1.92,-.71,-.43,.91,.39,.09],[1.92,-1.20,-.95,2.64,.97,-.59,.18],
 [.51,2.57,-1.4,3.22,.91,.39,-.07],[-.62,-2.52,.03,-.39,.84,.83,-.24]
];
const basal=[
 [-1.96,-.63,-.31,-.04,.93,.11,.11],[1.91,.54,-.22,.09,.93,-.26,.05],
 [-.97,1.57,-.15,-.34,.91,-.19,.08],[.85,-1.68,-.06,-.32,.93,.12,-.17]
];
// Rotate a tissue as a unit on tall screens. Free organisms can be
// rearranged, but a septum or a lamina must stay next to the same cell.
const wheat=[
 [-2.04,-.26,-.33,.16,.91,.26,.12],[2.01,.34,-.53,-.07,.95,-.38,.19],
 [-.37,2.25,-.36,-.12,.92,-.27,.28],[.39,-2.16,-.51,-.14,.91,.34,-.19]
];
const preparations={animal:basal,forest:leaf,syria:wheat,australia:hyphae};
const configurations={taiga:rods,magadi:rods,salinarum:rods,ocean:plankton};
export const fixedPreparation=host=>Object.hasOwn(preparations,host);

export function fieldLayout(host,portrait){
 return preparations[host]??configurations[host]?.[Number(portrait)]
}
