export type Profile = {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  isCreator: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
  videoCount: number;
  followerBonus: number;
  createdAt: string;
  isFollowing: boolean;
  isSelf: boolean;
};

export type FeedPost = {
  id: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  kind: "photo" | "carousel" | "reel";
  caption: string;
  mediaUrls: string[];
  location: string | null;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
  createdAt: string;
};

export type CommentItem = {
  id: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  body: string;
  createdAt: string;
};

export type StoryGroup = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  seen: boolean;
  items: { id: number; mediaUrl: string; createdAt: string }[];
};

export type VideoItem = {
  id: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationSeconds: number;
  views: number;
  category: string;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
  isFollowing: boolean;
  createdAt: string;
};

export type ConversationPreview = {
  id: number;
  other: {
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  lastBody: string;
  lastAt: string;
};

export type ChatMessage = {
  id: number;
  conversationId: number;
  senderId: string;
  body: string;
  createdAt: string;
};

export type Notice = {
  id: number;
  kind: string;
  actorId: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string | null;
  targetType: string | null;
  targetId: number | null;
  read: boolean;
  createdAt: string;
};

export type LiveSession = {
  id: number;
  hostId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  title: string;
  status: string;
  playbackUrl: string | null;
  thumbnailUrl: string | null;
  viewerCount: number;
  hearts: number;
  startedAt: string;
  isHost: boolean;
  isFollowing: boolean;
};

export type LiveChatLine = {
  id: number;
  userId: string;
  username: string;
  displayName: string;
  body: string;
  createdAt: string;
};

export type CallSession = {
  id: number;
  callerId: string;
  calleeId: string;
  kind: "voice" | "video";
  status: string;
  createdAt: string;
  other: {
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

