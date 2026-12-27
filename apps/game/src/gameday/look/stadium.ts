/**
 * The Stadium's top row as a picture to play football on: the photo's own camera, worked out from the lines of its field, and
 * where in the photo things are that the game draws over. The pictures' list is `assets/scenes/stadium.json`.
 */
import type { Vec } from "../skeleton.js";

/** Three rows of three. */
export type Mat3 = readonly number[];

export interface Seat {
  /** The photo in its own points, its middle and the length of the lens in them. */
  size: readonly [number, number];
  middle: readonly [number, number];
  lens: number;
  /** How the camera is turned (rows: right, down, ahead) and where it stands, in field yards. */
  turned: Mat3;
  at: Vec;
  /** From the field (x, y, z in yards) to the photo, three rows of four; and from the photo to the grass. */
  toPhoto: readonly number[];
  toField: Mat3;
}
export const SEAT: Seat = {
  size: [5296, 2270],
  middle: [2648, 1135],
  lens: 3370.1315535427543,
  turned: [
    0.6804419164416902, 0.7327862657519022, 0.00480490109602427,
    0.14047835929130978, -0.12400282729895043, -0.9822877019451524,
    -0.7192111156816068, 0.6690647110311898, -0.18731733377551854,
  ],
  at: [158.39684155008663, -58.87924539956841, 35.00877742276079],
  toPhoto: [
    384.5820397244634, 4286.285813815036, -479.82315104220953, 204950.68980242804,
    -339.2348394583413, 345.10706282927606, -3523.0439528175716, 197753.868708952,
    -0.7115774922243017, 0.6761660863592707, -0.18731733377551854, 159.87254528624936,
  ],
  toField: [
    -0.04949731012536086, -0.34452091894617753, 489.6078453381561,
    -0.054502132794732476, 0.13065609488905716, -91.74494905594395,
    1.0203890957473848e-5, -0.0020860276620074322, 1,
  ],
};

/** The four corners of the light-bulb scoreboard in the photo, clockwise from the top left. */
export const BOARD = [[1003.3, 239.9], [1466.6, 259.7], [1479.4, 510.7], [1026.8, 514.7]] as const;
/** The near goal posts, cut out of the photo so that a man can stand behind them: left, top, width and height. */
export const NEAR_POSTS = [3879, 1264, 212, 576] as const;
/**
 * The far goal posts in the photo, lines from one point to another and half of how wide each is: the uprights, the crossbar,
 * what it stands on, and the pad round that. A long lens leaves the stands behind them out of focus, and not them.
 */
export const FAR_POSTS: readonly { from: readonly [number, number]; to: readonly [number, number]; half: number }[] = [
  { from: [1716.4, 881], to: [1726, 1099], half: 2.1 }, { from: [1836.7, 881], to: [1845.8, 1083], half: 2.1 }, { from: [1724.5, 1099.6], to: [1846.5, 1083.6], half: 2 },
  { from: [1770, 1096], to: [1768.5, 1110], half: 4 }, { from: [1768, 1118], to: [1768, 1147], half: 6.4 },
];
/** Where the far and the near posts are along the field, in yards from the far end line. */
export const POSTS_AT = [-0.6, 120.6] as const;
/** Where the orange markers stand, in yards: at the corners of both end zones, and behind them in line with the hash marks. */
export const PYLONS = [
  [-0.95, 53.95], [9.6, 54.06], [110.3, 53.55], [120.12, 53.4], [-0.1, -0.45], [10, -0.27], [110, -0.02], [120.02, 0.02], [-1.22, 23.58], [-1.3, 29.75], [120.02, 23.58], [120.02, 29.75],
] as const;
/** Where the film of the people in front lies in the photo (left, top, width and height, in parts of it), and how much of its height is picture; the rest says where the people are. */
export const PEOPLE = [592 / 3061, 468 / 1312, 1968 / 3061, 842 / 1312] as const;
export const PEOPLE_PICTURE = 0.80024;

/** The photo's evening light: where the sun is, and the color of its light, the sky's and what the grass throws back; how the paint looks in the sun and out of it, and how much darker a shadow is. */
export const LIGHT = {
  sun: [0.545 * Math.cos(0.4014), 0.838 * Math.cos(0.4014), Math.sin(0.4014)] as Vec,
  sunColor: [1.36, 1.1, 0.74] as Vec,
  sky: [0.245, 0.272, 0.3] as Vec,
  grass: [0.05, 0.056, 0.018] as Vec,
  paintInSun: [0.76, 0.69, 0.545] as Vec,
  paintInShade: [0.285, 0.31, 0.3] as Vec,
  shade: [0.27, 0.36, 0.45] as Vec,
} as const;
