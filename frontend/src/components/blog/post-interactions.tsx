'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  CardBody,
  EmptyState,
  Field,
  Pagination,
  Textarea,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useAuth, useRequireLogin } from '@/lib/auth/auth-context';
import type { Page } from '@/lib/api/types';
import { formatDateTime, pluralize } from '@/lib/format';
import { ReportButton } from './report-button';
import type { BlogComment, BlogPost } from './types';

export function PostInteractions({ post }: { post: BlogPost }) {
  const { user, status } = useAuth();
  const requireLogin = useRequireLogin();
  const confirm = useConfirm();
  const toast = useToast();
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [comments, setComments] = useState<Page<BlogComment> | null>(null);
  const [page, setPage] = useState(1);
  const [content, setContent] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadComments = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      setComments(await api.get<Page<BlogComment>>(`/posts/${post.id}/comments`, { query: { page: targetPage, limit: 10 } }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [post.id]);

  useEffect(() => {
    void loadComments(page);
  }, [loadComments, page]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let active = true;
    api.get<BlogPost>(`/posts/${post.id}`)
      .then((data) => {
        if (active) {
          setLiked(data.likedByMe);
          setLikeCount(data.likeCount);
        }
      })
      .catch((error: unknown) => {
        if (active) toast.error(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [post.id, status, toast]);

  async function toggleLike() {
    if (!requireLogin()) return;
    setPending(true);
    try {
      const result = await (liked
        ? api.delete<{ liked: boolean; likeCount: number }>(`/posts/${post.id}/like`)
        : api.post<{ liked: boolean; likeCount: number }>(`/posts/${post.id}/like`));
      setLiked(result.liked);
      setLikeCount(result.likeCount);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  async function addComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!requireLogin()) return;
    setPending(true);
    setError(null);
    try {
      await api.post(`/posts/${post.id}/comments`, { content: content.trim() });
      setContent('');
      setPage(1);
      if (page === 1) await loadComments(1);
      toast.success('Comment added');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  async function saveComment(id: string) {
    setPending(true);
    setError(null);
    try {
      await api.patch(`/comments/${id}`, { content: editContent.trim() });
      setEditing(null);
      await loadComments(page);
      toast.success('Comment updated');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  async function deleteComment(comment: BlogComment) {
    if (
      !(await confirm({
        title: 'Delete this comment?',
        confirmLabel: 'Delete comment',
        tone: 'danger',
      }))
    )
      return;
    setPending(true);
    try {
      await api.delete(`/comments/${comment.id}`);
      toast.success('Comment deleted');
      await loadComments(page);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3 border-y border-line py-4">
        <Button variant={liked ? 'primary' : 'secondary'} onClick={toggleLike} loading={pending}>
          {liked ? '♥ Liked' : '♡ Like'} · {pluralize(likeCount, 'like')}
        </Button>
        <span className="text-sm text-ink-soft">{pluralize(post.commentCount, 'comment')}</span>
        <ReportButton type="post" id={post.id} />
      </div>

      <section aria-labelledby="comments-title" className="space-y-5">
        <div>
          <h2 id="comments-title" className="font-display text-2xl font-bold text-ink">Community discussion</h2>
          <p className="mt-1 text-sm text-ink-soft">{pluralize(comments?.total ?? post.commentCount, 'comment')}</p>
        </div>
        <form onSubmit={addComment} className="space-y-3">
          <Field label="Add a comment">
            <Textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Share a helpful thought..."
            />
          </Field>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-ink-faint">{content.length}/500</span>
            <Button type="submit" loading={pending} disabled={!content.trim()}>Post comment</Button>
          </div>
        </form>

        {error && <Alert tone="danger">{error}</Alert>}
        {loading ? (
          <p className="py-6 text-center text-sm text-ink-soft" role="status">Loading comments…</p>
        ) : comments?.items.length ? (
          <div className="space-y-3">
            {comments.items.map((comment) => {
              const isOwn = !!user && comment.author.id === user.id;
              return (
                <Card key={comment.id}>
                  <CardBody>
                    <div className="flex items-start gap-3">
                      <Avatar name={comment.author.name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                          {comment.author.id ? (
                            <Link href={`/authors/${comment.author.id}`} className="font-semibold hover:text-brand">
                              {comment.author.name}
                            </Link>
                          ) : <span className="font-semibold">{comment.author.name}</span>}
                          <time dateTime={comment.createdAt} className="text-ink-faint">
                            {formatDateTime(comment.createdAt)}
                          </time>
                        </div>
                        {editing === comment.id ? (
                          <div className="mt-3 space-y-2">
                            <Textarea value={editContent} onChange={(event) => setEditContent(event.target.value)} maxLength={500} rows={3} />
                            <div className="flex gap-2">
                              <Button size="sm" loading={pending} disabled={!editContent.trim()} onClick={() => void saveComment(comment.id)}>Save</Button>
                              <Button size="sm" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
                            </div>
                          </div>
                        ) : <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{comment.content}</p>}
                        <div className="mt-2 flex items-center gap-2">
                          {isOwn && editing !== comment.id && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setEditing(comment.id); setEditContent(comment.content); }}
                              >
                                Edit
                              </Button>
                              <Button size="sm" variant="ghost" disabled={pending} onClick={() => void deleteComment(comment)}>
                                Delete
                              </Button>
                            </>
                          )}
                          {!isOwn && <ReportButton type="comment" id={comment.id} />}
                        </div>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
            <Pagination page={comments.page} totalPages={comments.totalPages} onPageChange={setPage} />
          </div>
        ) : (
          <EmptyState title="No comments yet" description="Start the conversation with a thoughtful comment." />
        )}
      </section>
    </div>
  );
}
