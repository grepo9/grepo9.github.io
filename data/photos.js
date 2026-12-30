// Dimensions follow the displayed orientation. Only geotagged photos show the minimap.
// One regional pin for the three Bay Area photographs.
const bayArea = {
  name: 'Bay Area', place: 'California', lat: 37.74, lon: -122.25,
};

export const PHOTOS = [
  {
    collection: 'color',
    src: '/img/korea-japan-2026/DSCF1260-Alpine-Matched.webp', width: 2400, height: 1600,
    alt: 'A white arched bridge leading to a pavilion reflected in a winter pond',
    name: 'Hyangwonjeong', native: '향원정', lang: 'ko', place: 'Gyeongbokgung, Seoul',
    lat: 37.5826, lon: 126.977, tone: '#0a1416',
  },
  {
    collection: 'color',
    src: '/img/korea-japan-2026/torii.webp', width: 2400, height: 1350,
    alt: 'A cedar torii gate framed by dark evergreens and yellow autumn leaves',
    name: 'Meiji Jingu', native: '明治神宮', lang: 'ja', place: 'Shibuya, Tokyo',
    lat: 35.6764, lon: 139.6993, tone: '#170e09',
  },
  {
    collection: 'color',
    src: '/img/DSCF0363.JPG', width: 3340, height: 2226,
    alt: 'Curved white beams against a skyline of glass towers in Roppongi',
    name: 'Roppongi', native: '六本木', lang: 'ja', place: 'Minato, Tokyo',
    lat: 35.66246, lon: 139.7335, tone: '#0e151a',
  },
  {
    collection: 'color',
    src: '/img/DSCF0790.JPG', width: 3340, height: 2226,
    alt: 'A covered boat crossing the water in Kyoto',
    name: 'Kyoto', native: '京都', lang: 'ja', place: 'Japan',
    lat: 35, lon: 135.77, tone: '#17150e',
  },
  {
    collection: 'color',
    src: '/img/DSCF0396.JPG', width: 3340, height: 2226,
    alt: 'Mount Fuji rising above the rooftops',
    name: 'Mount Fuji', native: '富士山', lang: 'ja', place: 'Japan',
    lat: 35.36083, lon: 138.7275, tone: '#10131b',
  },
  {
    collection: 'color',
    ...bayArea,
    src: '/img/kodak200/DSCF0210.JPG', preview: '/img/previews/DSCF0210.webp', width: 7728, height: 5152,
    alt: 'Pink blossoms against a clouded blue sky', tone: '#131817',
  },
  {
    collection: 'color',
    ...bayArea,
    src: '/img/kodak200/DSCF0237.JPG', preview: '/img/previews/DSCF0237.webp', width: 7728, height: 5152,
    alt: 'A wooden sign in a sunlit meadow', tone: '#16190d',
  },
  {
    collection: 'color',
    ...bayArea,
    src: '/img/kodak200/DSCF0226.JPG', preview: '/img/previews/DSCF0226.webp', width: 7728, height: 5152,
    alt: 'Oak trees shading a grassy clearing', tone: '#11170d',
  },
  {
    collection: 'monochrome',
    src: '/img/DSCF0853.JPG', preview: '/img/previews/DSCF0853.webp', width: 7728, height: 5152,
    alt: 'A modern building and streetlights seen from below', tone: '#0b0d0d',
  },
  {
    collection: 'monochrome',
    src: '/img/DSCF0846.JPG', preview: '/img/previews/DSCF0846.webp', width: 5152, height: 7728,
    alt: 'A city street lined with trees and a tall brick building', tone: '#0b0d0d',
  },
];
