'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  Field,
  ImageUploader,
  Input,
  Select,
  Textarea,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { UploadedImage } from '@/lib/api/types';
import type { BlogPost, PostStatus } from './types';

export function PostEditor({ initialPost }: { initialPost?: BlogPost }) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [postId, setPostId] = useState(initialPost?.id ?? null);
  const [title, setTitle] = useState(initialPost?.title ?? '');
  const [content, setContent] = useState(initialPost?.content ?? '');
  const [tagsText, setTagsText] = useState(initialPost?.tags.join(', ') ?? '');
  const [status, setStatus] = useState<PostStatus>(initialPost?.status ?? 'draft');
  const [images, setImages] = useState<UploadedImage[]>(initialPost?.images ?? []);
  const [queuedImages, setQueuedImages] = useState<File[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);
    setFieldErrors({});
    const tags = [...new Set(tagsText.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
    if (tags.length > 5) {
      setFieldErrors({ tags: 'Use no more than 5 tags.' });
      setPending(false);
      return;
    }
    try {
      const payload = { title: title.trim(), content, tags, status };
      const post = postId
        ? await api.patch<BlogPost>(`/posts/${postId}`, payload)
        : await api.post<BlogPost>('/posts', payload);
      setPostId(post.id);
      if (queuedImages.length) {
        const uploaded = await api.upload<UploadedImage[]>(`/posts/${post.id}/images`, queuedImages);
        setImages((current) => [...current, ...uploaded]);
        setQueuedImages([]);
      }
      toast.success(status === 'published' ? 'Post published' : 'Draft saved');
      router.push(status === 'published' ? `/blog/${post.id}` : '/blog/mine');
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
        setFieldErrors(error.fieldErrors);
        setFormError('Please fix the highlighted fields.');
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setPending(false);
    }
  }

  async function upload(files: File[]) {
    if (!postId) {
      if (queuedImages.length + files.length > 5) {
        setFormError('You can add up to 5 images to a post.');
        return;
      }
      setQueuedImages((current) => [...current, ...files]);
      setFormError(null);
      return;
    }
    try {
      const uploaded = await api.upload<UploadedImage[]>(`/posts/${postId}/images`, files);
      setImages((current) => [...current, ...uploaded]);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  async function removeImage(image: UploadedImage) {
    if (!postId) return;
    if (
      !(await confirm({
        title: 'Remove this image?',
        description: 'This image will be permanently removed from the post.',
        confirmLabel: 'Remove image',
        tone: 'danger',
      }))
    )
      return;
    try {
      await api.delete(`/posts/${postId}/images/${image.id}`);
      setImages((current) => current.filter((item) => item.id !== image.id));
      toast.success('Image removed');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <Card>
        <CardBody className="space-y-5">
          <Field label="Post title" required error={fieldErrors.title}>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={150} minLength={3} required />
          </Field>
          <Field label="Your story" required error={fieldErrors.content} hint="Write at least 10 characters.">
            <Textarea value={content} onChange={(event) => setContent(event.target.value)} rows={14} minLength={10} maxLength={50000} required />
          </Field>
          <Field label="Tags" error={fieldErrors.tags} hint="Separate tags with commas. Up to 5 tags, 30 characters each.">
            <Input value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder="food, city guide, weekend" />
          </Field>
          <Field label="Visibility">
            <Select value={status} onChange={(event) => setStatus(event.target.value as PostStatus)}>
              <option value="draft">Save as draft</option>
              <option value="published">Publish now</option>
            </Select>
          </Field>
          <div className="space-y-2">
            <ImageUploader
              existing={images}
              max={5}
              disabled={pending || images.length + queuedImages.length >= 5}
              onAdd={upload}
              onRemove={postId ? removeImage : undefined}
              label="Post images"
            />
            {queuedImages.length > 0 && !postId && (
              <p className="text-sm text-ink-soft">
                {queuedImages.length} selected image{queuedImages.length === 1 ? '' : 's'} will upload when you save:
                {' '}{queuedImages.map((file) => file.name).join(', ')}
              </p>
            )}
          </div>
          {formError && <Alert tone="danger">{formError}</Alert>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <ButtonLink
              href={
                initialPost
                  ? initialPost.status === 'published' && !initialPost.hidden
                    ? `/blog/${initialPost.id}`
                    : '/blog/mine'
                  : '/blog'
              }
              variant="secondary"
            >
              Cancel
            </ButtonLink>
            <Button type="submit" loading={pending}>
              {status === 'published' ? 'Publish post' : 'Save draft'}
            </Button>
          </div>
        </CardBody>
      </Card>
    </form>
  );
}
