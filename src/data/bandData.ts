import type {
  BandMember,
  CloudAsset,
  CollabRequest,
  CustomDomain,
  MoneyState,
  ShopItem,
  TourShow,
  Track,
} from '../types';

import stageHeroImg from '../assets/images/band_hero_stage_1796018718635.jpg';
import mayaImg from '../assets/images/member_maya_vocals_1796018719136.jpg';
import marcusImg from '../assets/images/member_marcus_guitar_1796018719141.jpg';
import elenaImg from '../assets/images/member_elena_bass_1796018722019.jpg';
import devonImg from '../assets/images/member_devon_drums_1796018721947.jpg';
import albumNeonImg from '../assets/images/album_neon_echoes_1796018722576.jpg';

export const IMAGES = {
  stageHero: stageHeroImg,
  maya: mayaImg,
  marcus: marcusImg,
  elena: elenaImg,
  devon: devonImg,
  albumNeon: albumNeonImg,
};

export const BAND_PROFILE = {
  name: 'Velvet Static',
  handle: '@velvetstatic',
  cashtag: '$VelvetStatic',
  usdcVault: '0x71C4...9A4F',
  location: 'Portland, OR',
  genreLine: 'Shoegaze · Post-Punk · Dream Pop',
  releaseNotice: 'New EP "Neon Echoes" out now',
  heroImage: IMAGES.stageHero,
  avatarImage: IMAGES.albumNeon,
  about: {
    photo: IMAGES.stageHero,
    photoCaption: 'Live at Doug Fir Lounge — Analog Tape Tour, Portland OR',
    headline: 'Fuzz-drenched melodies built in a damp Pacific Northwest basement.',
    genres: ['Shoegaze', 'Post-Punk', 'Dream Pop', 'Lo-Fi Indie'],
    formed: 'Formed 2022 in Southeast Portland',
    writeup: [
      'Born out of late-night 4-track cassette sessions in Southeast Portland, Velvet Static blends chorus-soaked baritone guitars, driving motorik drums, and nostalgic analog synths into widescreen indie anthems.',
      'After self-releasing their debut bedroom EP, the four-piece built a dedicated following playing DIY warehouse rooms up and down the West Coast. Their live sets trade backing tracks for tube amplifiers, tape loops, and visceral volume.',
      'Their latest record, Neon Echoes, was tracked live to two-inch tape over nine rainy days—capturing every amplifier hiss, feedback swell, and unvarnished vocal take.',
    ],
    influences: 'Slowdive, Alvvays, Fontaines D.C., Cocteau Twins',
  },
  epk: {
    shortBio:
      'Velvet Static is a four-piece dream-punk and shoegaze band from Portland, OR pairing warm analog synthesizers, jagged baritone guitars, and urgent motorik grooves.',
    quickFacts: [
      { label: 'Lineup', value: '4-Piece', note: 'Vocals, Guitar, Bass/Synth, Drums' },
      { label: 'Hometown', value: 'Portland, OR', note: 'Pacific Northwest' },
      { label: 'Live Format', value: 'All-Hardware', note: 'Tube amps & analog tape' },
      { label: 'Booking Status', value: 'Open', note: 'Club & festival inquiries' },
    ],
    pressQuotes: [
      {
        quote: 'A hypnotic collision of shoegaze grandeur and basement garage-rock grit.',
        outlet: 'KEXP Sound & Vision',
        reviewer: 'Cheryl Waters, Host',
      },
      {
        quote: 'One of the most electrifying DIY live bands emerging from the Pacific Northwest.',
        outlet: 'Post-Trash',
        reviewer: 'Dan Goldin, Editor',
      },
      {
        quote: 'Midnight Static feels like driving 80mph through rain-soaked neon fog.',
        outlet: 'Indie Shuffle',
        reviewer: 'Jason Grishkoff, Founder',
      },
    ],
    stagePlot: [
      'Vocal Mic 1 (Center) + Fender Twin Reverb (Stage Left)',
      'Lead Guitar Stereo Rig (Stage Right) + Analog Tape Desk Table',
      'Ampeg SVT Bass Stack + Stereo Synth DI (Center-Right)',
      '4-Piece Acrylic Kit + Mono Drum Pad DI (Upstage Center)',
      '4x Floor Wedge Monitors (Standard festival throw-and-go)',
    ],
    contacts: {
      booking: 'booking@velvetstatic.band',
      press: 'press@velvetstatic.band',
      management: 'Nightshift Collective — Portland, OR',
    },
  },
};

export const BAND_MEMBERS: BandMember[] = [
  {
    id: 'maya-chen',
    name: 'Maya Chen',
    position: 'Lead Vocals & Rhythm Guitar',
    wallet: '0x49A1...82E0',
    cashtag: '$MayaChenMusic',
    photo: IMAGES.maya,
    bio: 'Maya writes the band’s vocal hooks and lyric sheets in battered spiral notebooks. Before founding Velvet Static, she spent four years scoring independent short films and engineering DIY punk sessions in Seattle.',
    quote: 'If a guitar riff does not sound slightly broken, it needs another fuzz pedal.',
    equipment: [
      {
        category: 'Guitars',
        items: ['1994 Fender Jazzmaster (Olympic White)', 'Danelectro 59M NOS+'],
      },
      {
        category: 'Amplification',
        items: ['Roland JC-120 Jazz Chorus', 'Fender Twin Reverb ’65 Reissue'],
      },
      {
        category: 'Pedalboard',
        items: [
          'Electro-Harmonix Op-Amp Big Muff',
          'Strymon BigSky Reverb',
          'Walrus Audio Julia Chorus',
          'EarthQuaker Dispatch Master',
        ],
      },
      {
        category: 'Microphones',
        items: ['Shure SM7B (Studio)', 'Sennheiser e935 (Live)'],
      },
    ],
  },
  {
    id: 'marcus-vance',
    name: 'Marcus Vance',
    position: 'Lead Guitar & Tape Loops',
    wallet: '0x88B2...11C4',
    cashtag: '$MarcusVancePDX',
    photo: IMAGES.marcus,
    bio: 'Architect of Velvet Static’s shimmering wall of sound. Marcus modifies vintage portable cassette decks into live pitch-shifted delay instruments and solders custom overdrive circuits between tour legs.',
    quote: 'Delay pedals are basically a fifth band member who never misses load-in.',
    equipment: [
      {
        category: 'Guitars',
        items: ['Gibson SG Standard (Heritage Cherry)', 'Reverend Descent RA Baritone'],
      },
      {
        category: 'Amplification',
        items: ['Vox AC30C2', 'Orange Rockerverb 50 MKIII'],
      },
      {
        category: 'Pedals & Analog Tape',
        items: [
          'Chase Bliss Mood MKII',
          'Modified Marantz PMD222 Cassette Deck',
          'Boss RE-202 Space Echo',
          'ProCo RAT 2',
        ],
      },
    ],
  },
  {
    id: 'elena-rostova',
    name: 'Elena Rostova',
    position: 'Bass Guitar & Analog Synths',
    wallet: '0x32F7...66D9',
    cashtag: '$ElenaBassSynth',
    photo: IMAGES.elena,
    bio: 'Classically trained on upright bass before falling in love with 1980s post-punk basslines and subtractive synthesis. Elena anchors the low end while weaving warm Juno chords underneath the guitars.',
    quote: 'Play the bass like a lead instrument, lock the kick drum like a machine.',
    equipment: [
      {
        category: 'Bass Guitars',
        items: ['1978 Fender Precision Bass (Flatwound Strings)', 'Rickenbacker 4003 (Jetglo)'],
      },
      {
        category: 'Synthesizers',
        items: ['Roland Juno-106', 'Korg Minilogue XD'],
      },
      {
        category: 'Amp & DI',
        items: ['Ampeg SVT-CL Head + 410HLF Cabinet', 'Tech 21 SansAmp Bass Driver DI'],
      },
    ],
  },
  {
    id: 'devon-brooks',
    name: 'Devon Brooks',
    position: 'Drums & Drum Machines',
    wallet: '0x95C4...04B1',
    cashtag: '$DevonDrums',
    photo: IMAGES.devon,
    bio: 'Equal parts krautrock motorik precision and explosive live indie dynamics. Devon integrates a sample pad beside his acoustic kit to trigger gated snares and sub drops directly from stage.',
    quote: 'Consistency creates hypnosis; dynamics wake the whole room up.',
    equipment: [
      {
        category: 'Acoustic Kit',
        items: ['Smoked Acrylic 4-Piece Shell Pack', '14x6.5 Ludwig Black Beauty Snare'],
      },
      {
        category: 'Cymbals',
        items: [
          'Istanbul Agop Xist 22" Ride',
          'Zildjian K Sweet 15" Hi-Hats',
          '19" K Dark Thin Crash',
        ],
      },
      {
        category: 'Electronics & Sticks',
        items: ['Roland SPD-SX Pro', 'Promark 5A Hickory Sticks'],
      },
    ],
  },
];

export const DISCOGRAPHY_TRACKS: Track[] = [
  {
    id: 'tr-1',
    title: 'Neon Echoes',
    release: 'Neon Echoes EP · 2026',
    durationLabel: '3:42',
    price: 1.29,
    cover: IMAGES.albumNeon,
    bpm: 124,
    synthPreset: 'shoegaze',
    notes: [220, 261.63, 329.63, 392.0],
  },
  {
    id: 'tr-2',
    title: 'Midnight Static',
    release: 'Neon Echoes EP · 2026',
    durationLabel: '4:08',
    price: 1.29,
    cover: IMAGES.albumNeon,
    bpm: 136,
    synthPreset: 'postpunk',
    notes: [164.81, 196.0, 246.94, 293.66],
  },
  {
    id: 'tr-3',
    title: 'Glass Cassette',
    release: 'Neon Echoes EP · 2026',
    durationLabel: '3:19',
    price: 1.29,
    cover: IMAGES.albumNeon,
    bpm: 108,
    synthPreset: 'dreampop',
    notes: [196.0, 246.94, 293.66, 369.99],
  },
  {
    id: 'tr-4',
    title: 'Rain on Hawthorne',
    release: 'Bedroom Tapes Single · 2025',
    durationLabel: '3:55',
    price: 1.0,
    cover: IMAGES.stageHero,
    bpm: 116,
    synthPreset: 'lofi',
    notes: [174.61, 220.0, 261.63, 329.63],
  },
];

export const INITIAL_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'merch-vinyl',
    title: 'Neon Echoes 12" Translucent Lime Vinyl',
    category: 'Music',
    price: 24.0,
    image: IMAGES.albumNeon,
    description:
      'Limited first pressing of 500 copies on 180g translucent chartreuse vinyl. Includes printed lyric zine and lossless download.',
    variants: ['180g Lime Vinyl'],
  },
  {
    id: 'merch-tee',
    title: 'Neon Echoes Heavyweight Tour Tee',
    category: 'Merch',
    price: 28.0,
    artKind: 'tee',
    description:
      '100% combed cotton washed charcoal tee with acid-chartreuse chest screenprint and Pacific Northwest tour dates on back.',
    variants: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'merch-cassette',
    title: 'Bedroom Tapes — Hand-Numbered Cassette',
    category: 'Music',
    price: 12.0,
    artKind: 'cassette',
    description:
      'Smoked translucent shell dubbed in real time on Tascam decks in Portland with folded J-card.',
    variants: ['Cassette + Sticker'],
  },
  {
    id: 'merch-hoodie',
    title: 'Velvet Static Boxy Pullover Hoodie',
    category: 'Merch',
    price: 52.0,
    artKind: 'hoodie',
    description:
      '420gsm heavyweight brushed fleece, tonal puff-print back crest, and embroidered sleeve monogram.',
    variants: ['M', 'L', 'XL'],
  },
  {
    id: 'merch-tote',
    title: 'Record Store Canvas Tote Bag',
    category: 'Merch',
    price: 16.0,
    artKind: 'tote',
    description:
      'Heavy 14oz unbleached cotton canvas with reinforced bottom gusset sized for up to ten 12-inch LPs.',
    variants: ['Natural / Black Ink'],
  },
];

export const INITIAL_DOMAINS: CustomDomain[] = [
  {
    id: 'dom-1',
    domain: 'velvetstatic.band',
    status: 'Verified · SSL Active',
    verified: true,
    primary: true,
    sslExpires: 'Nov 2027',
  },
];

export const INITIAL_CLOUD_ASSETS: CloudAsset[] = [
  {
    id: 'ast-1',
    name: 'VS_Acid_Badge_Logo.png',
    type: 'Logo',
    sizeMB: 1.8,
    createdAt: '2 days ago',
    preview: null,
    bgColor: '#121216',
    label: 'Acid Crest Logo',
  },
  {
    id: 'ast-2',
    name: 'Neon_Echoes_Tee_Front.png',
    type: 'T-Shirt Design',
    sizeMB: 4.2,
    createdAt: '5 days ago',
    preview: null,
    bgColor: '#18181D',
    label: 'Tour Tee Graphic',
  },
  {
    id: 'ast-3',
    name: 'Doug_Fir_Live_Press.jpg',
    type: 'Press Photo',
    sizeMB: 6.4,
    createdAt: '1 week ago',
    preview: IMAGES.stageHero,
    bgColor: '#18181D',
    label: 'Press Photo',
  },
];

export const INITIAL_MONEY_STATE: MoneyState = {
  treasuryBalance: 4820.5,
  breakdown: {
    cashApp: 1640.0,
    gigEscrow: 1950.0,
    web3Usdc: 890.5,
    streaming: 340.0,
  },
  contract: {
    network: 'Base Mainnet (L2)',
    address: '0x84E2...F91A',
    deployedAt: '2026-10-14',
    txHash: '0x9b31...4e7c',
    splits: [
      {
        memberId: 'maya-chen',
        name: 'Maya Chen',
        role: 'Vocals / Songwriting',
        wallet: '0x49A1...82E0',
        pct: 35,
        earned: 1687.18,
      },
      {
        memberId: 'marcus-vance',
        name: 'Marcus Vance',
        role: 'Lead Guitar / Tape',
        wallet: '0x88B2...11C4',
        pct: 25,
        earned: 1205.12,
      },
      {
        memberId: 'elena-rostova',
        name: 'Elena Rostova',
        role: 'Bass / Synths',
        wallet: '0x32F7...66D9',
        pct: 20,
        earned: 964.1,
      },
      {
        memberId: 'devon-brooks',
        name: 'Devon Brooks',
        role: 'Drums / Pad',
        wallet: '0x95C4...04B1',
        pct: 20,
        earned: 964.1,
      },
    ],
  },
  gigs: [
    {
      id: 'gig-1',
      venue: 'Doug Fir Lounge',
      city: 'Portland, OR',
      date: 'Nov 18',
      amount: 850,
      status: 'Paid',
      method: 'Cash App',
    },
    {
      id: 'gig-2',
      venue: 'Neumos',
      city: 'Seattle, WA',
      date: 'Dec 06',
      amount: 1200,
      status: 'Pending',
      method: 'Cash App / USDC',
    },
    {
      id: 'gig-3',
      venue: 'Rickshaw Stop',
      city: 'San Francisco, CA',
      date: 'Dec 14',
      amount: 950,
      status: 'Pending',
      method: 'Cash App / USDC',
    },
  ],
  ledger: [
    {
      id: 'tx-1',
      type: 'IN',
      title: 'Doug Fir Lounge Guarantee',
      category: 'Gig Collection',
      method: 'Cash App',
      amount: 850.0,
      date: 'Nov 18',
    },
    {
      id: 'tx-2',
      type: 'OUT',
      title: 'PrintShop PDX (50 Tour Tees)',
      category: 'Merch Expense',
      method: 'Band Card',
      amount: -340.0,
      date: 'Nov 15',
    },
    {
      id: 'tx-3',
      type: 'IN',
      title: 'Bandlinkz Shop Merch Batch',
      category: 'Merch Sales',
      method: 'Cash App',
      amount: 264.0,
      date: 'Nov 12',
    },
    {
      id: 'tx-4',
      type: 'OUT',
      title: 'Jackpot! Studio 2" Tape Reel',
      category: 'Studio Expense',
      method: 'USDC Vault',
      amount: -185.0,
      date: 'Nov 08',
    },
  ],
};

export const TOUR_SHOWS: TourShow[] = [
  {
    id: 'show-1',
    monthShort: 'DEC',
    dayNumber: '06',
    weekday: 'SUN',
    dateDisplay: 'Dec 6, 2026',
    doorsTime: '7:30 PM',
    startIso: '2026-12-07T03:30:00Z',
    endIso: '2026-12-07T07:00:00Z',
    venue: 'Neumos',
    city: 'Seattle, WA',
    region: 'Pacific NW',
    supportNote: 'with Pastel Fuzz & Echo Chamber',
    priceLabel: '$20 adv',
    status: 'Low Tickets',
    ticketUrl: 'https://dice.fm/search?query=Velvet+Static+Neumos',
  },
  {
    id: 'show-2',
    monthShort: 'DEC',
    dayNumber: '11',
    weekday: 'FRI',
    dateDisplay: 'Dec 11, 2026',
    doorsTime: '8:00 PM',
    startIso: '2026-12-12T04:00:00Z',
    endIso: '2026-12-12T07:30:00Z',
    venue: 'Mississippi Studios',
    city: 'Portland, OR',
    region: 'Pacific NW',
    supportNote: 'Hometown EP Release Show · 21+',
    priceLabel: '$18 adv',
    status: 'Low Tickets',
    ticketUrl: 'https://www.etix.com/ticket/online/search.jsp?keyword=Mississippi+Studios',
  },
  {
    id: 'show-3',
    monthShort: 'DEC',
    dayNumber: '14',
    weekday: 'MON',
    dateDisplay: 'Dec 14, 2026',
    doorsTime: '7:30 PM',
    startIso: '2026-12-15T03:30:00Z',
    endIso: '2026-12-15T07:00:00Z',
    venue: 'Rickshaw Stop',
    city: 'San Francisco, CA',
    region: 'West Coast',
    supportNote: 'with Nightblooms',
    priceLabel: '$22 adv',
    status: 'On Sale',
    ticketUrl: 'https://www.seetickets.us/wafform.aspx?_act=search&search=Rickshaw+Stop',
  },
  {
    id: 'show-4',
    monthShort: 'DEC',
    dayNumber: '18',
    weekday: 'FRI',
    dateDisplay: 'Dec 18, 2026',
    doorsTime: '8:00 PM',
    startIso: '2026-12-19T04:00:00Z',
    endIso: '2026-12-19T07:30:00Z',
    venue: 'The Echo',
    city: 'Los Angeles, CA',
    region: 'West Coast',
    supportNote: 'Late Show · All Ages',
    priceLabel: '$24 adv',
    status: 'On Sale',
    ticketUrl: 'https://www.ticketmaster.com/search?q=The+Echo+Los+Angeles',
  },
  {
    id: 'show-5',
    monthShort: 'JAN',
    dayNumber: '09',
    weekday: 'SAT',
    dateDisplay: 'Jan 9, 2027',
    doorsTime: '7:00 PM',
    startIso: '2027-01-10T03:00:00Z',
    endIso: '2027-01-10T06:30:00Z',
    venue: 'WOW Hall',
    city: 'Eugene, OR',
    region: 'Pacific NW',
    supportNote: 'All Ages DIY Benefit Show',
    priceLabel: '$15 adv',
    status: 'On Sale',
    ticketUrl: 'https://www.ticketweb.com/search?q=WOW+Hall+Eugene',
  },
];

export const INITIAL_COLLAB_REQUESTS: CollabRequest[] = [
  {
    id: 'col-1',
    artistName: 'Sable Drift',
    genre: 'Dream Pop / Ambient',
    portfolioUrl: 'https://sabledrift.bandcamp.com',
    collabType: 'Remix / Tape Rework',
    message:
      'Loved the chorus guitar textures on Neon Echoes. Would love to run your vocal stems through our Roland Space Echo for a B-side cassette remix.',
    submittedAt: '2 days ago',
  },
  {
    id: 'col-2',
    artistName: 'Kestrel Youth',
    genre: 'Post-Punk',
    portfolioUrl: 'https://open.spotify.com/artist/kestrelyouth',
    collabType: 'Live Bill / Tour Swap',
    message:
      'We are booking a Pacific Northwest weekender in February and would love to trade Olympia and Portland headline slots.',
    submittedAt: '5 days ago',
  },
];
