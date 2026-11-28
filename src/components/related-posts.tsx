import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';
import type { BlogPost } from '@/lib/types';

type RelatedPostsProps = {
  /** Sibling posts, already loaded from Postgres by the page. */
  posts: BlogPost[];
};

export default function RelatedPosts({ posts }: RelatedPostsProps) {
  if (posts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h4 className="font-semibold">Related Posts</h4>
      <div className="space-y-4">
        {posts.map((post) => {
          const postImage = PlaceHolderImages.find((img) => img.id === post.image);
          return (
            <Link key={post.id} href={`/blog/${post.slug}`} className="group flex items-center gap-4">
              {postImage && (
                <Image
                  src={postImage.imageUrl}
                  alt={post.title}
                  width={80}
                  height={80}
                  className="aspect-square rounded-md object-cover"
                />
              )}
              <div>
                <p className="text-sm font-semibold transition-colors group-hover:text-primary">{post.title}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(post.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
