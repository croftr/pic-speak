export interface Card {
  id: string;
  boardId: string;
  label: string;
  imageUrl: string;
  audioUrl: string;
  color?: string;
  order?: number;
  category?: string; // Optional free-text category for filtering cards (e.g., "Food", "Actions", "Feelings")
  templateKey?: string; // If set, this card references a template and cannot be edited
  sourceBoardId?: string; // If set, this card was inherited from a public board template and cannot be edited
}

export interface BatchCardInput {
  label?: string;
  imageUrl: string;
  audioUrl?: string;
  color?: string;
  category?: string;
  order?: number;
  sourceBoardId?: string;
  templateKey?: string;
}

export type BoardShareRole = 'viewer' | 'editor';
export type BoardAccessRole = 'none' | 'viewer' | 'editor' | 'owner' | 'admin';

export interface BoardShare {
  id: string;
  boardId: string;
  sharedWithEmail: string;
  sharedWithUserId?: string;
  role: BoardShareRole;
  sharedByUserId: string;
  createdAt: string;
  acceptedAt?: string;
}

export interface Board {
  id: string;
  userId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
  isPublic?: boolean;
  creatorName?: string;
  creatorImageUrl?: string;
  ownerEmail?: string;
  emailNotificationsEnabled?: boolean;
  coverImageUrl?: string; // Explicit cover set by the owner
  fallbackCoverImageUrl?: string; // Computed: first card's image (populated by board list queries only)
  likeCount?: number;
  commentCount?: number;
  cardCount?: number;
  customCardCount?: number;
  isLikedByUser?: boolean;
  sharedRole?: BoardShareRole; // Populated for boards in "Shared with me"
  shareCount?: number; // Number of named individuals this board is shared with
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  lastSignInAt?: string;
}

export interface BoardLike {
  id: string;
  userId: string;
  boardId: string;
  createdAt: string;
}

export interface BoardComment {
  id: string;
  userId: string;
  boardId: string;
  content: string;
  commenterName: string;
  commenterImageUrl?: string;
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
}

export interface ApiResponse {
  message: string;
  data?: unknown;
  error?: string;
}
