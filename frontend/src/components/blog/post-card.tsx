import Link from 'next/link';
import { Avatar, Badge, Card, CardBody } from '@/components/ui';
import { formatDate, pluralize } from '@/lib/format';
import type { BlogPostSummary } from './types';

export function PostCard({ post }: { post: BlogPostSummary }) {
  return (
    <Card className="h-full overflow-hidden border-t-4 border-t-brand/70">
      <CardBody className="flex h-full flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <Link key={tag} href={`/blog/tags/${encodeURIComponent(tag)}`}>
              <Badge tone="brand" className="hover:bg-brand hover:text-white">
                #{tag}
              </Badge>
            </Link>
          ))}
          {post.status === 'draft' && <Badge tone="signal">Draft</Badge>}
          {post.hidden && <Badge tone="danger">Hidden by moderators</Badge>}
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold leading-tight text-ink">
            <Link href={post.status === 'draft' || post.hidden ? `/blog/${post.id}/edit` : `/blog/${post.id}`} className="hover:text-brand hover:underline">
              {post.title}
            </Link>
          </h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
            <Avatar name={post.author.name} className="size-7" />
            {post.author.id ? (
              <Link href={`/authors/${post.author.id}`} className="font-medium hover:text-brand hover:underline">
                {post.author.name}
              </Link>
            ) : (
              <span>{post.author.name}</span>
            )}
            <span aria-hidden="true">·</span>
            <time dateTime={post.publishedAt ?? post.createdAt}>
              {formatDate(post.publishedAt ?? post.createdAt)}
            </time>
          </p>
        </div>
        <p className="line-clamp-4 whitespace-pre-line text-sm text-ink-soft">{post.excerpt}</p>
        <div className="mt-auto flex flex-wrap gap-4 border-t border-line pt-3 text-xs font-medium text-ink-soft">
          <span>{pluralize(post.likeCount, 'like')}</span>
          <span>{pluralize(post.commentCount, 'comment')}</span>
        </div>
      </CardBody>
    </Card>
  );
}
