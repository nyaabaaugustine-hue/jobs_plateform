import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

type StarRatingProps = {
  rating: number;
  className?: string;
};

export default function StarRating({ rating, className }: StarRatingProps) {
  return (
    <div
      role="img"
      aria-label={`${rating} out of 5 stars`}
      className={cn('flex items-center gap-0.5', className)}
    >
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={cn(
            'h-4 w-4',
            i < rating ? 'text-amber-700 fill-amber-600' : 'text-muted-foreground/60 fill-muted-foreground/20'
          )}
        />
      ))}
    </div>
  );
}
