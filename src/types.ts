export type PageId =
  | 'home'
  | 'about'
  | 'members'
  | 'member-detail'
  | 'epk'
  | 'discography'
  | 'tour'
  | 'collab'
  | 'shop'
  | 'pro'
  | 'domains'
  | 'cloud'
  | 'money'
  | 'sharron'
  | 'auth';

export type PageTheme = 'studio' | 'editorial' | 'zine';

export interface NavEntry {
  page: PageId;
  param: string | null;
}

export interface GearCategory {
  category: string;
  items: string[];
}

export interface BandMember {
  id: string;
  name: string;
  position: string;
  wallet: string;
  cashtag: string;
  photo: string;
  bio: string;
  quote: string;
  equipment: GearCategory[];
}

export interface Track {
  id: string;
  title: string;
  release: string;
  durationLabel: string;
  price: number;
  cover: string;
  bpm: number;
  synthPreset: 'shoegaze' | 'postpunk' | 'dreampop' | 'lofi';
  notes: number[];
}

export type MerchArtKind = 'tee' | 'hoodie' | 'cassette' | 'tote';

export interface ShopItem {
  id: string;
  title: string;
  category: 'Merch' | 'Music';
  price: number;
  image?: string;
  artKind?: MerchArtKind;
  description: string;
  variants: string[];
}

export interface CartItem {
  cartKey: string;
  id: string;
  title: string;
  price: number;
  variant: string;
  qty: number;
}

export interface CustomDomain {
  id: string;
  domain: string;
  status: string;
  verified: boolean;
  primary: boolean;
  sslExpires: string;
}

export interface CloudAsset {
  id: string;
  name: string;
  type: 'Logo' | 'T-Shirt Design' | 'Press Photo' | 'Merch Art';
  sizeMB: number;
  createdAt: string;
  preview: string | null;
  bgColor: string;
  label: string;
}

export interface ContractSplit {
  memberId: string;
  name: string;
  role: string;
  wallet: string;
  pct: number;
  earned: number;
}

export interface GigInvoice {
  id: string;
  venue: string;
  city: string;
  date: string;
  amount: number;
  status: 'Paid' | 'Pending';
  method: string;
}

export interface LedgerEntry {
  id: string;
  type: 'IN' | 'OUT';
  title: string;
  category: string;
  method: string;
  amount: number;
  date: string;
}

export interface MoneyState {
  treasuryBalance: number;
  breakdown: {
    cashApp: number;
    gigEscrow: number;
    web3Usdc: number;
    streaming: number;
  };
  contract: {
    network: string;
    address: string;
    deployedAt: string;
    txHash: string;
    splits: ContractSplit[];
  };
  gigs: GigInvoice[];
  ledger: LedgerEntry[];
}

export type AuthProvider = 'Google' | 'Web3 Wallet';
export type UserRole = 'Band Admin' | 'Band Member' | 'Tour Manager';
export type MemberStatus = 'pending' | 'active' | 'suspended';
export type BandMemberSlot = 'maya' | 'marcus' | 'elena' | 'devon' | 'unassigned';
export type CanonicalMemberId = 'maya' | 'marcus' | 'elena' | 'devon';
export type AuditAction =
  | 'SIGN_IN'
  | 'PROFILE_UPDATE'
  | 'WALLET_LINKED'
  | 'STEP_UP_APPROVED'
  | 'ROLE_UPDATED'
  | 'RIG_UPDATED'
  | 'SHARRON_ACTION';

export interface MemberAccountSwitches {
  publicProfileEnabled: boolean;
  cashAppPayoutsEnabled: boolean;
  web3PayoutsEnabled: boolean;
  collabAlertsEnabled: boolean;
  twoStepApprovalEnabled: boolean;
  sharronEnabled: boolean;
  sharronBookGigsEnabled: boolean;
  sharronSendEpkEnabled: boolean;
  sharronOutreachEnabled: boolean;
}

export type PlanTier = 'free' | 'pro';

export interface MemberAccountDoc {
  uid: string;
  email: string;
  displayName: string;
  bandMemberId: BandMemberSlot;
  role: UserRole;
  status: MemberStatus;
  cashtag: string;
  payoutWallet: string;
  deviceId: string;
  walletVerified: boolean;
  publicProfileEnabled?: boolean;
  cashAppPayoutsEnabled?: boolean;
  web3PayoutsEnabled?: boolean;
  collabAlertsEnabled?: boolean;
  twoStepApprovalEnabled?: boolean;
  sharronEnabled?: boolean;
  sharronBookGigsEnabled?: boolean;
  sharronSendEpkEnabled?: boolean;
  sharronOutreachEnabled?: boolean;
  gettingStartedCompleted?: boolean;
  planTier?: PlanTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberPublicProfileDoc {
  memberId: CanonicalMemberId;
  name: string;
  position: string;
  bio: string;
  quote: string;
  photoUrl: string;
  equipmentSummary: string[];
  updatedBy: string;
  updatedAt?: unknown;
}

export interface SecurityAuditLogDoc {
  id: string;
  uid: string;
  actorUid: string;
  action: AuditAction;
  summary: string;
  deviceId: string;
  createdAt?: unknown;
  timeLabel: string;
}

export interface AuthSession {
  uid: string;
  provider: AuthProvider;
  name: string;
  email: string;
  identityDetail: string;
  walletAddress?: string;
  walletVerified?: boolean;
  role: UserRole;
  status: MemberStatus;
  bandMemberId: BandMemberSlot;
  cashtag: string;
  deviceId: string;
  issuedAt: string;
}

export interface AuditEntry {
  id: string;
  event: string;
  time: string;
}

export interface CanvasElement {
  id: string;
  type: 'text' | 'sticker' | 'image';
  text?: string;
  symbol?: string;
  imgObj?: HTMLImageElement;
  x: number;
  y: number;
  size: number;
  color: string;
  rotation: number;
}

export interface BrushStroke {
  color: string;
  size: number;
  points: { x: number; y: number }[];
}

export interface TourShow {
  id: string;
  monthShort: string;
  dayNumber: string;
  weekday: string;
  dateDisplay: string;
  doorsTime: string;
  startIso: string;
  endIso: string;
  venue: string;
  city: string;
  region: 'Pacific NW' | 'West Coast';
  supportNote: string;
  priceLabel: string;
  status: 'On Sale' | 'Low Tickets';
  ticketUrl: string;
}

export interface CollabRequest {
  id: string;
  artistName: string;
  genre: string;
  portfolioUrl: string;
  collabType: string;
  message: string;
  submittedAt: string;
}

export type SharronCategory =
  | 'gig'
  | 'epk'
  | 'collab'
  | 'distribution'
  | 'pod'
  | 'ip'
  | 'strategy';

export type SharronActionType =
  | 'draft_gig_booking'
  | 'draft_epk_pitch'
  | 'propose_collab_request'
  | 'propose_ip_protection'
  | 'suggest_expansion_roadmap';

export type SharronPermissionKey =
  | 'sharronEnabled'
  | 'sharronBookGigsEnabled'
  | 'sharronSendEpkEnabled'
  | 'sharronOutreachEnabled';

export type SharronStatus = 'new' | 'approved' | 'executed' | 'dismissed';

export interface SharronProposedAction {
  category: SharronCategory;
  title: string;
  summary: string;
  actionType: SharronActionType;
  requiredPermission: SharronPermissionKey;
  priority: 'high' | 'medium' | 'low';
  targetEntity: string;
  locationOrChannel: string;
  proposedFee: number;
  draftText: string;
}

export interface SharronOpportunityDoc extends SharronProposedAction {
  id: string;
  uid: string;
  status: SharronStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  timeLabel?: string;
}

export interface CustomThemeSpec {
  baseLayout: PageTheme;
  themeName: string;
  moodNote: string;
  resetToDefault?: boolean;
  isLight?: boolean;
  bg?: string;
  surface?: string;
  surfaceAlt?: string;
  border?: string;
  text?: string;
  muted?: string;
  accent?: string;
  fontDisplay?: 'grotesque' | 'serif' | 'mono';
  cornerStyle?: 'rounded' | 'soft' | 'sharp';
}

export interface SharronChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedActions?: SharronProposedAction[];
  themeUpdate?: CustomThemeSpec | null;
  timeLabel: string;
}
