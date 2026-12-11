import type { PublicAuthor, UploadedImage } from '@/lib/api/types';

export type PostStatus = 'draft' | 'published';

export interface BlogPostSummary {
  id: string;
  title: string;
  excerpt: string;
  tags: string[];
  status: PostStatus;
  hidden: boolean;
  author: PublicAuthor;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  commentCount: number;
}

export interface BlogPost extends BlogPostSummary {
  content: string;
  images: UploadedImage[];
  likedByMe: boolean;
}

export interface BlogComment {
  id: string;
  postId: string;
  content: string;
  author: PublicAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAuthorPage {
  author: { id: string; name: string; joinedAt: string };
  posts: import('@/lib/api/types').Page<BlogPostSummary>;
  publicItineraries: import('@/lib/api/types').Page<{
    id: string;
    title: string;
    startDate: string;
    dayCount: number;
  }>;
}
